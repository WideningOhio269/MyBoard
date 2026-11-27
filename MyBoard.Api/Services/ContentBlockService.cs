using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using MyBoard.Api.Data;
using MyBoard.Api.Dtos;
using MyBoard.Api.Models;

namespace MyBoard.Api.Services
{
    // #region DuplicateContentTypeException
    // Signals that a Card or Frame already has a ContentBlock with the requested
    // ContentTypeKey. Mapped to 409 Conflict at the controller boundary.
    public class DuplicateContentTypeException : Exception
    {
        public DuplicateContentTypeException(string message) : base(message) { }
    }
    // #endregion DuplicateContentTypeException

    // #region IContentBlockService
    public interface IContentBlockService
    {
        Task<List<ContentBlockResponseDto>?> GetBlocksByCardAsync(Guid cardId);
        Task<List<ContentBlockResponseDto>?> GetBlocksByFrameAsync(Guid frameId);
        Task<ContentBlockResponseDto?> GetBlockByIdAsync(Guid blockId);
        Task<ContentBlockResponseDto> CreateBlockAsync(CreateContentBlockDto dto);
        Task<ContentBlockResponseDto?> UpdateBlockAsync(Guid blockId, UpdateContentBlockDto dto);
        Task<bool> DeleteBlockAsync(Guid blockId);
    }
    // #endregion IContentBlockService

    // #region ContentBlockService
    public class ContentBlockService : IContentBlockService
    {
        // ContentJson is treated as an opaque blob by the backend. We cap it to keep
        // pathological payloads from bloating the database or slowing the API.
        private const int MaxContentJsonBytes = 1_048_576; // 1 MB

        private readonly MyBoardDbContext _context;

        public ContentBlockService(MyBoardDbContext context)
        {
            _context = context;
        }

        // #region GetBlocksByCard
        public async Task<List<ContentBlockResponseDto>?> GetBlocksByCardAsync(Guid cardId)
        {
            var cardExists = await _context.Cards.AnyAsync(c => c.Id == cardId);
            if (!cardExists) return null;

            return await _context.ContentBlocks
                .Where(cb => cb.CardId == cardId)
                .OrderBy(cb => cb.SortOrder)
                .Select(cb => MapToDto(cb))
                .ToListAsync();
        }
        // #endregion GetBlocksByCard

        // #region GetBlocksByFrame
        public async Task<List<ContentBlockResponseDto>?> GetBlocksByFrameAsync(Guid frameId)
        {
            var frameExists = await _context.Frames.AnyAsync(f => f.Id == frameId);
            if (!frameExists) return null;

            return await _context.ContentBlocks
                .Where(cb => cb.FrameId == frameId)
                .OrderBy(cb => cb.SortOrder)
                .Select(cb => MapToDto(cb))
                .ToListAsync();
        }
        // #endregion GetBlocksByFrame

        // #region GetBlockById
        public async Task<ContentBlockResponseDto?> GetBlockByIdAsync(Guid blockId)
        {
            var block = await _context.ContentBlocks.FindAsync(blockId);
            return block is null ? null : MapToDto(block);
        }
        // #endregion GetBlockById

        // #region CreateBlock
        public async Task<ContentBlockResponseDto> CreateBlockAsync(CreateContentBlockDto dto)
        {
            // Parent invariant: exactly one of CardId/FrameId must be set.
            var hasCard = dto.CardId is not null;
            var hasFrame = dto.FrameId is not null;
            if (hasCard == hasFrame)
                throw new InvalidOperationException("Exactly one of CardId or FrameId must be provided.");

            // Content type key is required.
            if (string.IsNullOrWhiteSpace(dto.ContentTypeKey))
                throw new InvalidOperationException("ContentTypeKey is required.");

            // ContentJson must be valid JSON and within the size cap.
            ValidateContentJson(dto.ContentJson);

            // Parent existence guard.
            if (hasCard)
            {
                var cardExists = await _context.Cards.AnyAsync(c => c.Id == dto.CardId);
                if (!cardExists)
                    throw new InvalidOperationException($"Card '{dto.CardId}' does not exist.");
            }
            else
            {
                var frameExists = await _context.Frames.AnyAsync(f => f.Id == dto.FrameId);
                if (!frameExists)
                    throw new InvalidOperationException($"Frame '{dto.FrameId}' does not exist.");
            }

            // Option A: exactly one ContentBlock per ContentTypeKey per parent.
            // Duplicate insert is a 409 at the controller boundary.
            var duplicateExists = await _context.ContentBlocks.AnyAsync(cb =>
                cb.ContentTypeKey == dto.ContentTypeKey &&
                cb.CardId == dto.CardId &&
                cb.FrameId == dto.FrameId);
            if (duplicateExists)
            {
                var parentDesc = hasCard ? $"Card '{dto.CardId}'" : $"Frame '{dto.FrameId}'";
                throw new DuplicateContentTypeException(
                    $"{parentDesc} already has a ContentBlock of type '{dto.ContentTypeKey}'.");
            }

            var now = DateTime.UtcNow;
            var block = new ContentBlock
            {
                Id = Guid.NewGuid(),
                CardId = dto.CardId,
                FrameId = dto.FrameId,
                ContentTypeKey = dto.ContentTypeKey,
                ContentJson = dto.ContentJson,
                SortOrder = dto.SortOrder ?? 0,
                CreatedAt = now,
                UpdatedAt = now
            };

            _context.ContentBlocks.Add(block);
            await _context.SaveChangesAsync();

            return MapToDto(block);
        }
        // #endregion CreateBlock

        // #region UpdateBlock
        public async Task<ContentBlockResponseDto?> UpdateBlockAsync(Guid blockId, UpdateContentBlockDto dto)
        {
            // Flat route: the block's actual parent is whatever the database says.
            // The caller doesn't get to supply it, and we don't trust anything except
            // the row itself. This keeps the seam clean for a future auth layer.
            var block = await _context.ContentBlocks.FindAsync(blockId);
            if (block is null) return null;

            if (dto.ContentJson is null && dto.SortOrder is null)
                throw new InvalidOperationException("At least one of ContentJson or SortOrder must be provided.");

            if (dto.ContentJson is not null)
            {
                ValidateContentJson(dto.ContentJson);
                block.ContentJson = dto.ContentJson;
            }

            if (dto.SortOrder is not null)
            {
                block.SortOrder = dto.SortOrder.Value;
            }

            block.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            return MapToDto(block);
        }
        // #endregion UpdateBlock

        // #region DeleteBlock
        public async Task<bool> DeleteBlockAsync(Guid blockId)
        {
            // Same flat-route habit: read the block from the DB before acting on it.
            var block = await _context.ContentBlocks.FindAsync(blockId);
            if (block is null) return false;

            _context.ContentBlocks.Remove(block);
            await _context.SaveChangesAsync();
            return true;
        }
        // #endregion DeleteBlock

        // #region ValidateContentJson
        private static void ValidateContentJson(string contentJson)
        {
            if (contentJson is null)
                throw new InvalidOperationException("ContentJson is required.");

            var byteCount = System.Text.Encoding.UTF8.GetByteCount(contentJson);
            if (byteCount > MaxContentJsonBytes)
                throw new InvalidOperationException(
                    $"ContentJson exceeds the {MaxContentJsonBytes} byte limit ({byteCount} bytes).");

            try
            {
                using var _ = JsonDocument.Parse(contentJson);
            }
            catch (JsonException ex)
            {
                throw new InvalidOperationException($"ContentJson is not valid JSON: {ex.Message}");
            }
        }
        // #endregion ValidateContentJson

        // #region MapToDto
        private static ContentBlockResponseDto MapToDto(ContentBlock block)
        {
            return new ContentBlockResponseDto
            {
                Id = block.Id,
                CardId = block.CardId,
                FrameId = block.FrameId,
                ContentTypeKey = block.ContentTypeKey,
                ContentJson = block.ContentJson,
                SortOrder = block.SortOrder,
                CreatedAt = block.CreatedAt,
                UpdatedAt = block.UpdatedAt
            };
        }
        // #endregion MapToDto
    }
    // #endregion ContentBlockService
}

using Microsoft.EntityFrameworkCore;
using MyBoard.Api.Data;
using MyBoard.Api.Dtos;
using MyBoard.Api.Models;

namespace MyBoard.Api.Services
{
    // #region IFrameService
    public interface IFrameService
    {
        Task<List<FrameResponseDto>> GetFramesByCardAsync(Guid cardId);
        Task<FrameResponseDto?> GetFrameByIdAsync(Guid frameId);
        Task<FrameResponseDto> CreateFrameAsync(CreateFrameDto dto);
        Task<FrameResponseDto?> UpdateFrameNameAsync(Guid frameId, UpdateFrameNameDto dto);
        Task<FrameResponseDto?> UpdateFrameSizeAsync(Guid frameId, UpdateFrameSizeDto dto);
        Task<FrameResponseDto?> UpdateFramePositionAsync(Guid frameId, UpdateFramePositionDto dto);
        Task<FrameResponseDto?> UpdateFrameCollapsedAsync(Guid frameId, UpdateFrameCollapsedDto dto);
        Task<bool> DeleteFrameAsync(Guid frameId);
    }
    // #endregion IFrameService

    // #region FrameService
    public class FrameService : IFrameService
    {
        private readonly MyBoardDbContext _context;

        public FrameService(MyBoardDbContext context)
        {
            _context = context;
        }

        // #region GetFramesByCard
        public async Task<List<FrameResponseDto>> GetFramesByCardAsync(Guid cardId)
        {
            return await _context.Frames
                .Where(f => f.CardId == cardId)
                .Select(f => MapToDto(f))
                .ToListAsync();
        }
        // #endregion GetFramesByCard

        // #region GetFrameById
        public async Task<FrameResponseDto?> GetFrameByIdAsync(Guid frameId)
        {
            var frame = await _context.Frames.FindAsync(frameId);
            return frame is null ? null : MapToDto(frame);
        }
        // #endregion GetFrameById

        // #region CreateFrame
        public async Task<FrameResponseDto> CreateFrameAsync(CreateFrameDto dto)
        {
            // Verify the parent Card exists before creating a Frame inside it
            var cardExists = await _context.Cards.AnyAsync(c => c.Id == dto.CardId);
            if (!cardExists)
                throw new InvalidOperationException($"Card '{dto.CardId}' does not exist.");

            var frame = new Frame
            {
                Id = Guid.NewGuid(),
                CardId = dto.CardId,
                Name = dto.Name,
                PositionX = dto.PositionX,
                PositionY = dto.PositionY,
                Width = dto.Width,
                Height = dto.Height,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            _context.Frames.Add(frame);
            await _context.SaveChangesAsync();

            return MapToDto(frame);
        }
        // #endregion CreateFrame

        // #region UpdateFrameName
        public async Task<FrameResponseDto?> UpdateFrameNameAsync(Guid frameId, UpdateFrameNameDto dto)
        {
            var frame = await _context.Frames.FindAsync(frameId);
            if (frame is null) return null;

            frame.Name = dto.Name;
            frame.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            return MapToDto(frame);
        }
        // #endregion UpdateFrameName

        // #region UpdateFrameSize
        public async Task<FrameResponseDto?> UpdateFrameSizeAsync(Guid frameId, UpdateFrameSizeDto dto)
        {
            var frame = await _context.Frames.FindAsync(frameId);
            if (frame is null) return null;

            frame.Width = dto.Width;
            frame.Height = dto.Height;
            frame.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            return MapToDto(frame);
        }
        // #endregion UpdateFrameSize

        // #region UpdateFramePosition
        public async Task<FrameResponseDto?> UpdateFramePositionAsync(Guid frameId, UpdateFramePositionDto dto)
        {
            var frame = await _context.Frames.FindAsync(frameId);
            if (frame is null) return null;

            frame.PositionX = dto.PositionX;
            frame.PositionY = dto.PositionY;
            frame.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            return MapToDto(frame);
        }
        // #endregion UpdateFramePosition

        // #region UpdateFrameCollapsed
        public async Task<FrameResponseDto?> UpdateFrameCollapsedAsync(Guid frameId, UpdateFrameCollapsedDto dto)
        {
            var frame = await _context.Frames.FindAsync(frameId);
            if (frame is null) return null;

            frame.IsCollapsed = dto.IsCollapsed;
            frame.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            return MapToDto(frame);
        }
        // #endregion UpdateFrameCollapsed

        // #region DeleteFrame
        public async Task<bool> DeleteFrameAsync(Guid frameId)
        {
            var frame = await _context.Frames.FindAsync(frameId);
            if (frame is null) return false;

            _context.Frames.Remove(frame);
            await _context.SaveChangesAsync();
            return true;
        }
        // #endregion DeleteFrame

        // #region MapToDto
        private static FrameResponseDto MapToDto(Frame frame)
        {
            return new FrameResponseDto
            {
                Id = frame.Id,
                CardId = frame.CardId,
                Name = frame.Name,
                PositionX = frame.PositionX,
                PositionY = frame.PositionY,
                Width = frame.Width,
                Height = frame.Height,
                IsCollapsed = frame.IsCollapsed,
                CreatedAt = frame.CreatedAt,
                UpdatedAt = frame.UpdatedAt
            };
        }
        // #endregion MapToDto
    }
    // #endregion FrameService
}
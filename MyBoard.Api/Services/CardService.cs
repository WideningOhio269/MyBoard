using Microsoft.EntityFrameworkCore;
using MyBoard.Api.Data;
using MyBoard.Api.Dtos;
using MyBoard.Api.Models;

namespace MyBoard.Api.Services
{
    // #region ICardService
    // Deliberately scoped: only the new pin endpoint goes through a service/DTO
    // for now. CardsController's existing position/size/create/delete endpoints
    // keep calling MyBoardDbContext directly - refactoring them is real cleanup,
    // tracked separately, not bundled into this feature.
    public interface ICardService
    {
        Task<CardResponseDto?> UpdateGlobalPinAsync(Guid whiteboardId, Guid cardId, UpdateCardPinDto dto);
        Task<CardResponseDto?> UpdateNameAsync(Guid whiteboardId, Guid cardId, UpdateCardNameDto dto);
        Task<CardResponseDto?> DuplicateAsync(Guid whiteboardId, Guid cardId, DuplicateCardDto dto);
    }
    // #endregion ICardService

    // #region CardService
    public class CardService : ICardService
    {
        private readonly MyBoardDbContext _context;

        public CardService(MyBoardDbContext context)
        {
            _context = context;
        }

        // #region UpdateGlobalPin
        public async Task<CardResponseDto?> UpdateGlobalPinAsync(Guid whiteboardId, Guid cardId, UpdateCardPinDto dto)
        {
            var card = await _context.Cards
                .FirstOrDefaultAsync(c => c.Id == cardId && c.WhiteboardId == whiteboardId);
            if (card is null) return null;

            card.IsGlobalPin = dto.IsGlobalPin;
            card.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            return MapToDto(card);
        }
        // #endregion UpdateGlobalPin

        // #region UpdateName
        public async Task<CardResponseDto?> UpdateNameAsync(Guid whiteboardId, Guid cardId, UpdateCardNameDto dto)
        {
            var card = await _context.Cards
                .FirstOrDefaultAsync(c => c.Id == cardId && c.WhiteboardId == whiteboardId);
            if (card is null) return null;

            card.Name = dto.Name.Trim();
            card.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            return MapToDto(card);
        }
        // #endregion UpdateName

        // #region Duplicate
        // Copies a Card with its Frames and every ContentBlock, whatever its type:
        // ContentJson stays opaque, so plugin content is copied too. One
        // SaveChanges call, so a copy is never left half-made.
        public async Task<CardResponseDto?> DuplicateAsync(Guid whiteboardId, Guid cardId, DuplicateCardDto dto)
        {
            var source = await _context.Cards
                .AsNoTracking()
                .Include(c => c.ContentBlocks)
                .Include(c => c.Frames).ThenInclude(f => f.ContentBlocks)
                .FirstOrDefaultAsync(c => c.Id == cardId && c.WhiteboardId == whiteboardId);
            if (source is null) return null;

            var now = DateTime.UtcNow;
            ContentBlock CopyBlock(ContentBlock block) => new()
            {
                Id = Guid.NewGuid(),
                ContentTypeKey = block.ContentTypeKey,
                ContentJson = block.ContentJson,
                SortOrder = block.SortOrder,
                CreatedAt = now,
                UpdatedAt = now,
            };

            var copy = new Card
            {
                Id = Guid.NewGuid(),
                WhiteboardId = whiteboardId,
                Name = source.Name,
                PositionX = dto.PositionX,
                PositionY = dto.PositionY,
                Width = source.Width,
                Height = source.Height,
                CreatedAt = now,
                UpdatedAt = now,
                ContentBlocks = source.ContentBlocks.Select(CopyBlock).ToList(),
                Frames = source.Frames.Select(f => new Frame
                {
                    Id = Guid.NewGuid(),
                    Name = f.Name,
                    PositionX = f.PositionX,
                    PositionY = f.PositionY,
                    Width = f.Width,
                    Height = f.Height,
                    IsCollapsed = f.IsCollapsed,
                    CreatedAt = now,
                    UpdatedAt = now,
                    ContentBlocks = f.ContentBlocks.Select(CopyBlock).ToList(),
                }).ToList(),
            };

            _context.Cards.Add(copy);
            await _context.SaveChangesAsync();
            return MapToDto(copy);
        }
        // #endregion Duplicate

        // #region MapToDto
        private static CardResponseDto MapToDto(Card card)
        {
            return new CardResponseDto
            {
                Id = card.Id,
                WhiteboardId = card.WhiteboardId,
                Name = card.Name,
                PositionX = card.PositionX,
                PositionY = card.PositionY,
                Width = card.Width,
                Height = card.Height,
                IsGlobalPin = card.IsGlobalPin,
                IsLocalPin = card.IsLocalPin,
                CreatedAt = card.CreatedAt,
                UpdatedAt = card.UpdatedAt,
            };
        }
        // #endregion MapToDto
    }
    // #endregion CardService
}

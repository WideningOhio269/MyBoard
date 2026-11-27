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

        // #region MapToDto
        private static CardResponseDto MapToDto(Card card)
        {
            return new CardResponseDto
            {
                Id = card.Id,
                WhiteboardId = card.WhiteboardId,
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

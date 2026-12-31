using System;

namespace MyBoard.Api.Dtos
{
    // #region UpdateCardPinDto
    public class UpdateCardPinDto
    {
        public bool IsGlobalPin { get; set; }
    }
    // #endregion UpdateCardPinDto

    // #region DuplicateCardDto
    public class DuplicateCardDto
    {
        public double PositionX { get; set; }
        public double PositionY { get; set; }
    }
    // #endregion DuplicateCardDto

    // #region CardResponseDto
    public class CardResponseDto
    {
        public Guid Id { get; set; }
        public Guid WhiteboardId { get; set; }
        public double PositionX { get; set; }
        public double PositionY { get; set; }
        public double Width { get; set; }
        public double Height { get; set; }
        public bool IsGlobalPin { get; set; }
        public bool IsLocalPin { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
    // #endregion CardResponseDto
}

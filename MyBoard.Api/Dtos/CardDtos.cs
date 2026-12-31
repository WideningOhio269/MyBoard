using System;
using System.ComponentModel.DataAnnotations;

namespace MyBoard.Api.Dtos
{
    // #region UpdateCardPinDto
    public class UpdateCardPinDto
    {
        public bool IsGlobalPin { get; set; }
    }
    // #endregion UpdateCardPinDto

    // #region UpdateCardNameDto
    public class UpdateCardNameDto
    {
        // An empty name is valid: it returns the Card to its default label.
        [Required(AllowEmptyStrings = true)]
        public string Name { get; set; } = string.Empty;
    }
    // #endregion UpdateCardNameDto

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
        public string Name { get; set; } = string.Empty;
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

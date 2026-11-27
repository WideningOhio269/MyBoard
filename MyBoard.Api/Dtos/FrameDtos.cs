using System;

namespace MyBoard.Api.Dtos
{
    // #region CreateFrameDto
    public class CreateFrameDto
    {
        public Guid CardId { get; set; }
        public string Name { get; set; } = string.Empty;
        public double PositionX { get; set; }
        public double PositionY { get; set; }
        public double Width { get; set; }
        public double Height { get; set; }
    }
    // #endregion CreateFrameDto

    // #region UpdateFrameNameDto
    public class UpdateFrameNameDto
    {
        public string Name { get; set; } = string.Empty;
    }
    // #endregion UpdateFrameNameDto

    // #region UpdateFrameSizeDto
    public class UpdateFrameSizeDto
    {
        public double Width { get; set; }
        public double Height { get; set; }
    }
    // #endregion UpdateFrameSizeDto

    // #region UpdateFramePositionDto
    public class UpdateFramePositionDto
    {
        public double PositionX { get; set; }
        public double PositionY { get; set; }
    }
    // #endregion UpdateFramePositionDto

    // #region UpdateFrameCollapsedDto
    public class UpdateFrameCollapsedDto
    {
        public bool IsCollapsed { get; set; }
    }
    // #endregion UpdateFrameCollapsedDto

    // #region FrameResponseDto
    public class FrameResponseDto
    {
        public Guid Id { get; set; }
        public Guid CardId { get; set; }
        public string Name { get; set; } = string.Empty;
        public double PositionX { get; set; }
        public double PositionY { get; set; }
        public double Width { get; set; }
        public double Height { get; set; }
        public bool IsCollapsed { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
    // #endregion FrameResponseDto
}
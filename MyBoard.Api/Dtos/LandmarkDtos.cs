using System;

namespace MyBoard.Api.Dtos
{
    // #region CreateLandmarkDto
    public class CreateLandmarkDto
    {
        public Guid WhiteboardId { get; set; }
        public string Name { get; set; } = string.Empty;
        public double PositionX { get; set; }
        public double PositionY { get; set; }
    }
    // #endregion CreateLandmarkDto

    // #region UpdateLandmarkNameDto
    public class UpdateLandmarkNameDto
    {
        public string Name { get; set; } = string.Empty;
    }
    // #endregion UpdateLandmarkNameDto

    // #region UpdateLandmarkPositionDto
    public class UpdateLandmarkPositionDto
    {
        public double PositionX { get; set; }
        public double PositionY { get; set; }
    }
    // #endregion UpdateLandmarkPositionDto

    // #region LandmarkResponseDto
    public class LandmarkResponseDto
    {
        public Guid Id { get; set; }
        public Guid WhiteboardId { get; set; }
        public string Name { get; set; } = string.Empty;
        public double PositionX { get; set; }
        public double PositionY { get; set; }
    }
    // #endregion LandmarkResponseDto
}

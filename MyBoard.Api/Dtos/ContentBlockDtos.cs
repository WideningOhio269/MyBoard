using System;

namespace MyBoard.Api.Dtos
{
    // #region CreateContentBlockDto
    public class CreateContentBlockDto
    {
        // Parent is taken from the route, never the body. Kept here so the service can
        // set exactly one of CardId/FrameId based on which nested route was called.
        public Guid? CardId { get; set; }
        public Guid? FrameId { get; set; }

        public string ContentTypeKey { get; set; } = string.Empty;
        public string ContentJson { get; set; } = "{}";
        public int? SortOrder { get; set; }
    }
    // #endregion CreateContentBlockDto

    // #region UpdateContentBlockDto
    public class UpdateContentBlockDto
    {
        // Both optional so callers can update either field on its own.
        // At least one must be non-null; the service enforces that.
        public string? ContentJson { get; set; }
        public int? SortOrder { get; set; }
    }
    // #endregion UpdateContentBlockDto

    // #region ContentBlockResponseDto
    public class ContentBlockResponseDto
    {
        public Guid Id { get; set; }
        public Guid? CardId { get; set; }
        public Guid? FrameId { get; set; }
        public string ContentTypeKey { get; set; } = string.Empty;
        public string ContentJson { get; set; } = "{}";
        public int SortOrder { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
    // #endregion ContentBlockResponseDto
}

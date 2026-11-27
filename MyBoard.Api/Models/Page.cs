// MyBoard.Api/Models/Page.cs
namespace MyBoard.Api.Models;

/// <summary>
/// An imported external file dropped into a Card or Frame as a viewable object.
/// Pages are not working surfaces - they are read-only imported documents only.
/// The file bytes live on disk. This record stores the reference and metadata.
/// Supported types: pdf, docx, image, and similar external formats.
/// </summary>
public class Page
{
    public Guid Id { get; set; }

    // Exactly one of these will be set - a Page lives in either a Card or a Frame
    public Guid? CardId { get; set; }
    public Guid? FrameId { get; set; }

    public string FileName { get; set; } = string.Empty;

    // e.g. "pdf", "docx", "image" - used by the frontend to choose a viewer
    public string FileType { get; set; } = string.Empty;

    // Path to the file on the server's local disk, relative to the storage root
    public string StoragePath { get; set; } = string.Empty;

    public DateTime ImportedAt { get; set; }

    // Navigation
    public Card? Card { get; set; }
    public Frame? Frame { get; set; }
}
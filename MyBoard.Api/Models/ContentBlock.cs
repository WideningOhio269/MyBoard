// MyBoard.Api/Models/ContentBlock.cs
namespace MyBoard.Api.Models;

/// <summary>
/// A single piece of content inside a Card or Frame.
/// This is the extensibility anchor of the content system.
///
/// Cards and Frames can hold multiple ContentBlocks of different types,
/// allowing text, drawings, and images to coexist in the same container.
///
/// ContentTypeKey references a registered plugin in the ContentTypeRegistry.
/// The shape of ContentJson is entirely defined by that plugin - the database
/// stores it as a plain string and does not interpret it.
///
/// Built-in type keys: "text", "drawing"
/// Community plugins register their own keys through IContentTypePlugin.
/// </summary>
public class ContentBlock
{
    public Guid Id { get; set; }

    // Exactly one of these will be set - a block belongs to either a Card or a Frame
    public Guid? CardId { get; set; }
    public Guid? FrameId { get; set; }

    /// <summary>
    /// Matches a TypeKey registered in the ContentTypeRegistry.
    /// Never hardcode checks against this value - always route through the registry.
    /// </summary>
    public string ContentTypeKey { get; set; } = "text";

    /// <summary>
    /// JSON payload whose shape is defined by the plugin that owns ContentTypeKey.
    /// Stored as a plain string. The application layer handles serialization.
    /// </summary>
    public string ContentJson { get; set; } = "{}";

    /// <summary>
    /// Render order within the parent Card or Frame. Lower values render first.
    /// </summary>
    public int SortOrder { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    // Navigation
    public Card? Card { get; set; }
    public Frame? Frame { get; set; }
}
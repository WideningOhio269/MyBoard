// MyBoard.Api/Models/Frame.cs
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace MyBoard.Api.Models;

/// <summary>
/// A confined, fixed-size workspace nested inside a Card.
/// Frames are intentionally bounded - they are not infinite canvases.
/// Like Cards, Frames are containers whose content lives in ContentBlocks.
/// </summary>
public class Frame
{
    public Guid Id { get; set; }
    public Guid CardId { get; set; }
    public string Name { get; set; } = string.Empty;

    // Position relative to parent Card's top-left corner
    public double PositionX { get; set; }
    public double PositionY { get; set; }

    public double Width { get; set; }
    public double Height { get; set; }

    // When true, the frontend renders a small collapsed pill instead of the
    // full frame. Width/Height are preserved so expanding restores the size.
    public bool IsCollapsed { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    // Navigation
    public Card Card { get; set; } = null!;
    public ICollection<ContentBlock> ContentBlocks { get; set; } = new List<ContentBlock>();
    public ICollection<Page> Pages { get; set; } = new List<Page>();
}
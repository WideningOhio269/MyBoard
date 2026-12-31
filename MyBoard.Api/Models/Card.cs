// MyBoard.Api/Models/Card.cs
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace MyBoard.Api.Models;

/// <summary>
/// The fundamental working unit placed on a Whiteboard.
/// Cards are containers - their actual content lives in ContentBlocks,
/// allowing multiple content types (text, drawing, image) to coexist.
/// </summary>
public class Card
{
    public Guid Id { get; set; }
    public Guid WhiteboardId { get; set; }

    // Empty means the Card has never been named; the frontend shows a default label.
    public string Name { get; set; } = string.Empty;

    // Position and size on the infinite canvas
    public double PositionX { get; set; }
    public double PositionY { get; set; }
    public double Width { get; set; }
    public double Height { get; set; }

    // Pin state - IsLocalPin is defined but reserved for a future phase
    public bool IsGlobalPin { get; set; }
    public bool IsLocalPin { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    // Navigation
    public Whiteboard Whiteboard { get; set; } = null!;
    public ICollection<Frame> Frames { get; set; } = new List<Frame>();
    public ICollection<ContentBlock> ContentBlocks { get; set; } = new List<ContentBlock>();
    public ICollection<CardLink> OutgoingLinks { get; set; } = new List<CardLink>();
    public ICollection<CardLink> IncomingLinks { get; set; } = new List<CardLink>();
    public ICollection<Page> Pages { get; set; } = new List<Page>();
}
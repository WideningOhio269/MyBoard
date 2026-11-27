// MyBoard.Api/Models/CardLink.cs
namespace MyBoard.Api.Models;

/// <summary>
/// A directional connection between two Cards, rendered as a visible
/// connection line on the Whiteboard canvas.
/// </summary>
public class CardLink
{
    public Guid Id { get; set; }
    public Guid SourceCardId { get; set; }
    public Guid TargetCardId { get; set; }

    // Optional label displayed on the connection line
    public string? Label { get; set; }

    // Navigation
    public Card SourceCard { get; set; } = null!;
    public Card TargetCard { get; set; } = null!;
}
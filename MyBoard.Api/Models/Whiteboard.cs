// MyBoard.Api/Models/Whiteboard.cs
namespace MyBoard.Api.Models;

/// <summary>
/// The infinite canvas. A maximum of two Whiteboards exist by product design.
/// Everything persistent on the canvas belongs to a Whiteboard.
/// </summary>
public class Whiteboard
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    // Navigation
    public ICollection<Card> Cards { get; set; } = new List<Card>();
    public ICollection<Landmark> Landmarks { get; set; } = new List<Landmark>();
}
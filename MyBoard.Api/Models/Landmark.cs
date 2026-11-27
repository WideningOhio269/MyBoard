// MyBoard.Api/Models/Landmark.cs
namespace MyBoard.Api.Models;

/// <summary>
/// A named navigation anchor dropped on the Whiteboard canvas.
/// Landmarks enable instant jump navigation and appear in the mini-map panel.
/// </summary>
public class Landmark
{
    public Guid Id { get; set; }
    public Guid WhiteboardId { get; set; }
    public string Name { get; set; } = string.Empty;
    public double PositionX { get; set; }
    public double PositionY { get; set; }

    // Navigation
    public Whiteboard Whiteboard { get; set; } = null!;
}
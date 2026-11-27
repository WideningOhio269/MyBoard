// MyBoard.Api/Controllers/WhiteboardsController.cs
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MyBoard.Api.Data;
using MyBoard.Api.Models;

namespace MyBoard.Api.Controllers;

/// <summary>
/// Handles all HTTP requests related to Whiteboards.
/// Controllers handle HTTP only - business logic belongs in a Service layer
/// which will be introduced once the full-stack connection is verified.
/// </summary>
[ApiController]
[Route("api/whiteboards")]
public class WhiteboardsController : ControllerBase
{
    private readonly MyBoardDbContext _context;

    public WhiteboardsController(MyBoardDbContext context)
    {
        _context = context;
    }

    // GET api/whiteboards
    // Returns all Whiteboards. Used to verify full-stack communication.
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var whiteboards = await _context.Whiteboards.ToListAsync();
        return Ok(whiteboards);
    }

    // POST api/whiteboards
    // Creates a new Whiteboard. Enforces the two-Whiteboard maximum by design.
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateWhiteboardRequest request)
    {
        var count = await _context.Whiteboards.CountAsync();
        if (count >= 2)
        {
            return BadRequest("MyBoard supports a maximum of two Whiteboards by design.");
        }

        var whiteboard = new Whiteboard
        {
            Id = Guid.NewGuid(),
            Name = request.Name,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.Whiteboards.Add(whiteboard);
        await _context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetAll), new { id = whiteboard.Id }, whiteboard);
    }
}

// Temporary request shape - DTOs will replace this once the service layer is introduced
public record CreateWhiteboardRequest(string Name);
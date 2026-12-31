// MyBoard.Api/Controllers/CardsController.cs
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MyBoard.Api.Data;
using MyBoard.Api.Dtos;
using MyBoard.Api.Models;
using MyBoard.Api.Services;

namespace MyBoard.Api.Controllers;

/// <summary>
/// Handles all HTTP requests related to Cards.
/// Cards are the fundamental working unit placed on a Whiteboard canvas.
/// </summary>
[ApiController]
[Route("api/whiteboards/{whiteboardId}/cards")]
public class CardsController : ControllerBase
{
    private readonly MyBoardDbContext _context;
    private readonly ICardService _cardService;

    public CardsController(MyBoardDbContext context, ICardService cardService)
    {
        _context = context;
        _cardService = cardService;
    }

    // GET api/whiteboards/{whiteboardId}/cards
    // Returns all Cards belonging to a Whiteboard, used on canvas load
    [HttpGet]
    public async Task<IActionResult> GetAll(Guid whiteboardId)
    {
        var cards = await _context.Cards
            .Where(c => c.WhiteboardId == whiteboardId)
            .ToListAsync();

        return Ok(cards);
    }

    // POST api/whiteboards/{whiteboardId}/cards
    // Creates a new Card at the given canvas position
    [HttpPost]
    public async Task<IActionResult> Create(Guid whiteboardId, [FromBody] CreateCardRequest request)
    {
        var whiteboardExists = await _context.Whiteboards.AnyAsync(w => w.Id == whiteboardId);
        if (!whiteboardExists)
            return NotFound($"Whiteboard {whiteboardId} not found.");

      //Create a new Card action
        var card = new Card
        {
            Id = Guid.NewGuid(),
            WhiteboardId = whiteboardId,
            PositionX = request.PositionX,
            PositionY = request.PositionY,
            Width = request.Width ?? 200,
            Height = request.Height ?? 150,
            IsGlobalPin = false,
            IsLocalPin = false,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.Cards.Add(card);
        await _context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetAll), new { whiteboardId }, card);
    }

    // PATCH api/whiteboards/{whiteboardId}/cards/{cardId}/position
    // Updates a Card's position after it has been dragged on the canvas
    [HttpPatch("{cardId}/position")]
    public async Task<IActionResult> UpdatePosition(Guid whiteboardId, Guid cardId, [FromBody] UpdateCardPositionRequest request)
    {
        var card = await _context.Cards
            .FirstOrDefaultAsync(c => c.Id == cardId && c.WhiteboardId == whiteboardId);

        if (card == null)
            return NotFound($"Card {cardId} not found.");

        card.PositionX = request.PositionX;
        card.PositionY = request.PositionY;
        card.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        return Ok(card);
    }

    // PATCH api/whiteboards/{whiteboardId}/cards/{cardId}/size
    // Updates a Card's dimensions after it has been resized on the canvas
    [HttpPatch("{cardId}/size")]
    public async Task<IActionResult> UpdateSize(Guid whiteboardId, Guid cardId, [FromBody] UpdateCardSizeRequest request)
    {
        var card = await _context.Cards
            .FirstOrDefaultAsync(c => c.Id == cardId && c.WhiteboardId == whiteboardId);

        if (card == null)
            return NotFound($"Card {cardId} not found.");

        card.Width = request.Width;
        card.Height = request.Height;
        card.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        return Ok(card);
    }

    // PATCH api/whiteboards/{whiteboardId}/cards/{cardId}/pin
    // Toggles a Card's Global Pin state. Routed through ICardService/DTOs per
    // the correct pattern - the endpoints above keep their existing shape,
    // since refactoring them is separate cleanup, not part of this feature.
    [HttpPatch("{cardId}/pin")]
    public async Task<ActionResult<CardResponseDto>> UpdatePin(Guid whiteboardId, Guid cardId, [FromBody] UpdateCardPinDto dto)
    {
        var card = await _cardService.UpdateGlobalPinAsync(whiteboardId, cardId, dto);
        if (card is null) return NotFound($"Card {cardId} not found.");
        return Ok(card);
    }

    // PATCH api/whiteboards/{whiteboardId}/cards/{cardId}/name
    // Renames a Card; an empty name returns it to its default label
    [HttpPatch("{cardId}/name")]
    public async Task<ActionResult<CardResponseDto>> UpdateName(Guid whiteboardId, Guid cardId, [FromBody] UpdateCardNameDto dto)
    {
        var card = await _cardService.UpdateNameAsync(whiteboardId, cardId, dto);
        if (card is null) return NotFound($"Card {cardId} not found.");
        return Ok(card);
    }

    // POST api/whiteboards/{whiteboardId}/cards/{cardId}/duplicate
    // Copies a Card, including its Frames and their content, to a new position
    [HttpPost("{cardId}/duplicate")]
    public async Task<ActionResult<CardResponseDto>> Duplicate(Guid whiteboardId, Guid cardId, [FromBody] DuplicateCardDto dto)
    {
        var card = await _cardService.DuplicateAsync(whiteboardId, cardId, dto);
        if (card is null) return NotFound($"Card {cardId} not found.");
        return Ok(card);
    }

    // DELETE api/whiteboards/{whiteboardId}/cards/{cardId}
    // Permanently removes a Card. Any Frames or ContentBlocks attached to it
    // are removed automatically through EF Core's cascade delete behavior.
    [HttpDelete("{cardId}")]
    public async Task<IActionResult> Delete(Guid whiteboardId, Guid cardId)
    {
        var card = await _context.Cards
            .FirstOrDefaultAsync(c => c.Id == cardId && c.WhiteboardId == whiteboardId);

        if (card == null)
            return NotFound($"Card {cardId} not found.");

        _context.Cards.Remove(card);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}



// Temporary request shapes - DTOs will replace these when the service layer is introduced
public record CreateCardRequest(double PositionX, double PositionY, double? Width, double? Height);
public record UpdateCardPositionRequest(double PositionX, double PositionY);

public record UpdateCardSizeRequest(double Width, double Height);
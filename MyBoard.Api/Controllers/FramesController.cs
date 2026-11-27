using Microsoft.AspNetCore.Mvc;
using MyBoard.Api.Dtos;
using MyBoard.Api.Services;

namespace MyBoard.Api.Controllers
{
    // #region FramesController
    [ApiController]
    [Route("api/cards/{cardId}/frames")]
    public class FramesController : ControllerBase
    {
        private readonly IFrameService _frameService;

        public FramesController(IFrameService frameService)
        {
            _frameService = frameService;
        }

        // #region GetFramesByCard
        [HttpGet]
        public async Task<ActionResult<List<FrameResponseDto>>> GetFramesByCard(Guid cardId)
        {
            var frames = await _frameService.GetFramesByCardAsync(cardId);
            return Ok(frames);
        }
        // #endregion GetFramesByCard

        // #region GetFrameById
        [HttpGet("{id}")]
        public async Task<ActionResult<FrameResponseDto>> GetFrameById(Guid cardId, Guid id)
        {
            var frame = await _frameService.GetFrameByIdAsync(id);
            if (frame is null) return NotFound();

            // Guard: the Frame must actually belong to the Card named in the route
            if (frame.CardId != cardId) return NotFound();

            return Ok(frame);
        }
        // #endregion GetFrameById

        // #region CreateFrame
        [HttpPost]
        public async Task<ActionResult<FrameResponseDto>> CreateFrame(Guid cardId, CreateFrameDto dto)
        {
            // The Card comes from the route, not the body - the URL is the source of truth
            dto.CardId = cardId;

            try
            {
                var frame = await _frameService.CreateFrameAsync(dto);
                return CreatedAtAction(nameof(GetFrameById), new { cardId, id = frame.Id }, frame);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(ex.Message);
            }
        }
        // #endregion CreateFrame

        // #region UpdateFrameName
        [HttpPatch("{id}/name")]
        public async Task<ActionResult<FrameResponseDto>> UpdateFrameName(Guid cardId, Guid id, UpdateFrameNameDto dto)
        {
            var frame = await _frameService.UpdateFrameNameAsync(id, dto);
            if (frame is null) return NotFound();
            return Ok(frame);
        }
        // #endregion UpdateFrameName

        // #region UpdateFrameSize
        [HttpPatch("{id}/size")]
        public async Task<ActionResult<FrameResponseDto>> UpdateFrameSize(Guid cardId, Guid id, UpdateFrameSizeDto dto)
        {
            var frame = await _frameService.UpdateFrameSizeAsync(id, dto);
            if (frame is null) return NotFound();
            return Ok(frame);
        }
        // #endregion UpdateFrameSize

        // #region UpdateFramePosition
        [HttpPatch("{id}/position")]
        public async Task<ActionResult<FrameResponseDto>> UpdateFramePosition(Guid cardId, Guid id, UpdateFramePositionDto dto)
        {
            var frame = await _frameService.UpdateFramePositionAsync(id, dto);
            if (frame is null) return NotFound();
            return Ok(frame);
        }
        // #endregion UpdateFramePosition

        // #region UpdateFrameCollapsed
        [HttpPatch("{id}/collapsed")]
        public async Task<ActionResult<FrameResponseDto>> UpdateFrameCollapsed(Guid cardId, Guid id, UpdateFrameCollapsedDto dto)
        {
            var frame = await _frameService.UpdateFrameCollapsedAsync(id, dto);
            if (frame is null) return NotFound();
            return Ok(frame);
        }
        // #endregion UpdateFrameCollapsed

        // #region DeleteFrame
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteFrame(Guid cardId, Guid id)
        {
            var deleted = await _frameService.DeleteFrameAsync(id);
            if (!deleted) return NotFound();
            return NoContent();
        }
        // #endregion DeleteFrame
    }
    // #endregion FramesController
}
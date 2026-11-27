using Microsoft.AspNetCore.Mvc;
using MyBoard.Api.Dtos;
using MyBoard.Api.Services;

namespace MyBoard.Api.Controllers
{
    // #region ContentBlocksController
    // Generic controller for any ContentBlock type. It does not know about "text",
    // "drawing", or any specific content type - keys are opaque strings, JSON is
    // opaque payload. When the plugin registry lands, per-type validation is added
    // in the service without touching this file.
    [ApiController]
    public class ContentBlocksController : ControllerBase
    {
        private readonly IContentBlockService _contentBlockService;

        public ContentBlocksController(IContentBlockService contentBlockService)
        {
            _contentBlockService = contentBlockService;
        }

        // #region GetBlocksByCard
        [HttpGet("api/cards/{cardId}/content-blocks")]
        public async Task<ActionResult<List<ContentBlockResponseDto>>> GetBlocksByCard(Guid cardId)
        {
            var blocks = await _contentBlockService.GetBlocksByCardAsync(cardId);
            if (blocks is null) return NotFound();
            return Ok(blocks);
        }
        // #endregion GetBlocksByCard

        // #region GetBlocksByFrame
        [HttpGet("api/frames/{frameId}/content-blocks")]
        public async Task<ActionResult<List<ContentBlockResponseDto>>> GetBlocksByFrame(Guid frameId)
        {
            var blocks = await _contentBlockService.GetBlocksByFrameAsync(frameId);
            if (blocks is null) return NotFound();
            return Ok(blocks);
        }
        // #endregion GetBlocksByFrame

        // #region GetBlockById
        [HttpGet("api/content-blocks/{id}", Name = "GetContentBlockById")]
        public async Task<ActionResult<ContentBlockResponseDto>> GetBlockById(Guid id)
        {
            var block = await _contentBlockService.GetBlockByIdAsync(id);
            if (block is null) return NotFound();
            return Ok(block);
        }
        // #endregion GetBlockById

        // #region GetBlockByIdUnderCard
        // Parent-guarded variant: the block must actually belong to the Card in the route.
        [HttpGet("api/cards/{cardId}/content-blocks/{id}")]
        public async Task<ActionResult<ContentBlockResponseDto>> GetBlockByIdUnderCard(Guid cardId, Guid id)
        {
            var block = await _contentBlockService.GetBlockByIdAsync(id);
            if (block is null || block.CardId != cardId) return NotFound();
            return Ok(block);
        }
        // #endregion GetBlockByIdUnderCard

        // #region GetBlockByIdUnderFrame
        [HttpGet("api/frames/{frameId}/content-blocks/{id}")]
        public async Task<ActionResult<ContentBlockResponseDto>> GetBlockByIdUnderFrame(Guid frameId, Guid id)
        {
            var block = await _contentBlockService.GetBlockByIdAsync(id);
            if (block is null || block.FrameId != frameId) return NotFound();
            return Ok(block);
        }
        // #endregion GetBlockByIdUnderFrame

        // #region CreateBlockUnderCard
        [HttpPost("api/cards/{cardId}/content-blocks")]
        public async Task<ActionResult<ContentBlockResponseDto>> CreateBlockUnderCard(Guid cardId, CreateContentBlockDto dto)
        {
            // Route wins over body - the URL is the source of truth for the parent.
            dto.CardId = cardId;
            dto.FrameId = null;

            return await CreateBlockCore(dto);
        }
        // #endregion CreateBlockUnderCard

        // #region CreateBlockUnderFrame
        [HttpPost("api/frames/{frameId}/content-blocks")]
        public async Task<ActionResult<ContentBlockResponseDto>> CreateBlockUnderFrame(Guid frameId, CreateContentBlockDto dto)
        {
            dto.FrameId = frameId;
            dto.CardId = null;

            return await CreateBlockCore(dto);
        }
        // #endregion CreateBlockUnderFrame

        // #region CreateBlockCore
        private async Task<ActionResult<ContentBlockResponseDto>> CreateBlockCore(CreateContentBlockDto dto)
        {
            try
            {
                var block = await _contentBlockService.CreateBlockAsync(dto);
                return CreatedAtRoute("GetContentBlockById", new { id = block.Id }, block);
            }
            catch (DuplicateContentTypeException ex)
            {
                return Conflict(ex.Message);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(ex.Message);
            }
        }
        // #endregion CreateBlockCore

        // #region UpdateBlock
        [HttpPut("api/content-blocks/{id}")]
        public async Task<ActionResult<ContentBlockResponseDto>> UpdateBlock(Guid id, UpdateContentBlockDto dto)
        {
            try
            {
                var block = await _contentBlockService.UpdateBlockAsync(id, dto);
                if (block is null) return NotFound();
                return Ok(block);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(ex.Message);
            }
        }
        // #endregion UpdateBlock

        // #region DeleteBlock
        [HttpDelete("api/content-blocks/{id}")]
        public async Task<IActionResult> DeleteBlock(Guid id)
        {
            var deleted = await _contentBlockService.DeleteBlockAsync(id);
            if (!deleted) return NotFound();
            return NoContent();
        }
        // #endregion DeleteBlock
    }
    // #endregion ContentBlocksController
}

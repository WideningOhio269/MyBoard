using Microsoft.AspNetCore.Mvc;
using MyBoard.Api.Dtos;
using MyBoard.Api.Services;

namespace MyBoard.Api.Controllers
{
    // #region LandmarksController
    [ApiController]
    [Route("api/whiteboards/{whiteboardId}/landmarks")]
    public class LandmarksController : ControllerBase
    {
        private readonly ILandmarkService _landmarkService;

        public LandmarksController(ILandmarkService landmarkService)
        {
            _landmarkService = landmarkService;
        }

        // #region GetLandmarksByWhiteboard
        [HttpGet]
        public async Task<ActionResult<List<LandmarkResponseDto>>> GetLandmarksByWhiteboard(Guid whiteboardId)
        {
            var landmarks = await _landmarkService.GetLandmarksByWhiteboardAsync(whiteboardId);
            return Ok(landmarks);
        }
        // #endregion GetLandmarksByWhiteboard

        // #region GetLandmarkById
        [HttpGet("{id}")]
        public async Task<ActionResult<LandmarkResponseDto>> GetLandmarkById(Guid whiteboardId, Guid id)
        {
            var landmark = await _landmarkService.GetLandmarkByIdAsync(id);
            if (landmark is null) return NotFound();

            // Guard: the Landmark must actually belong to the Whiteboard named in the route
            if (landmark.WhiteboardId != whiteboardId) return NotFound();

            return Ok(landmark);
        }
        // #endregion GetLandmarkById

        // #region CreateLandmark
        [HttpPost]
        public async Task<ActionResult<LandmarkResponseDto>> CreateLandmark(Guid whiteboardId, CreateLandmarkDto dto)
        {
            // The Whiteboard comes from the route, not the body - the URL is the source of truth
            dto.WhiteboardId = whiteboardId;

            try
            {
                var landmark = await _landmarkService.CreateLandmarkAsync(dto);
                return CreatedAtAction(nameof(GetLandmarkById), new { whiteboardId, id = landmark.Id }, landmark);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(ex.Message);
            }
        }
        // #endregion CreateLandmark

        // #region UpdateLandmarkName
        [HttpPatch("{id}/name")]
        public async Task<ActionResult<LandmarkResponseDto>> UpdateLandmarkName(Guid whiteboardId, Guid id, UpdateLandmarkNameDto dto)
        {
            try
            {
                var landmark = await _landmarkService.UpdateLandmarkNameAsync(id, dto);
                if (landmark is null) return NotFound();
                return Ok(landmark);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(ex.Message);
            }
        }
        // #endregion UpdateLandmarkName

        // #region UpdateLandmarkPosition
        [HttpPatch("{id}/position")]
        public async Task<ActionResult<LandmarkResponseDto>> UpdateLandmarkPosition(Guid whiteboardId, Guid id, UpdateLandmarkPositionDto dto)
        {
            var landmark = await _landmarkService.UpdateLandmarkPositionAsync(id, dto);
            if (landmark is null) return NotFound();
            return Ok(landmark);
        }
        // #endregion UpdateLandmarkPosition

        // #region DeleteLandmark
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteLandmark(Guid whiteboardId, Guid id)
        {
            var deleted = await _landmarkService.DeleteLandmarkAsync(id);
            if (!deleted) return NotFound();
            return NoContent();
        }
        // #endregion DeleteLandmark
    }
    // #endregion LandmarksController
}

using Microsoft.EntityFrameworkCore;
using MyBoard.Api.Data;
using MyBoard.Api.Dtos;
using MyBoard.Api.Models;

namespace MyBoard.Api.Services
{
    // #region ILandmarkService
    public interface ILandmarkService
    {
        Task<List<LandmarkResponseDto>> GetLandmarksByWhiteboardAsync(Guid whiteboardId);
        Task<LandmarkResponseDto?> GetLandmarkByIdAsync(Guid landmarkId);
        Task<LandmarkResponseDto> CreateLandmarkAsync(CreateLandmarkDto dto);
        Task<LandmarkResponseDto?> UpdateLandmarkNameAsync(Guid landmarkId, UpdateLandmarkNameDto dto);
        Task<LandmarkResponseDto?> UpdateLandmarkPositionAsync(Guid landmarkId, UpdateLandmarkPositionDto dto);
        Task<bool> DeleteLandmarkAsync(Guid landmarkId);
    }
    // #endregion ILandmarkService

    // #region LandmarkService
    public class LandmarkService : ILandmarkService
    {
        private readonly MyBoardDbContext _context;

        public LandmarkService(MyBoardDbContext context)
        {
            _context = context;
        }

        // #region GetLandmarksByWhiteboard
        public async Task<List<LandmarkResponseDto>> GetLandmarksByWhiteboardAsync(Guid whiteboardId)
        {
            return await _context.Landmarks
                .Where(l => l.WhiteboardId == whiteboardId)
                .Select(l => MapToDto(l))
                .ToListAsync();
        }
        // #endregion GetLandmarksByWhiteboard

        // #region GetLandmarkById
        public async Task<LandmarkResponseDto?> GetLandmarkByIdAsync(Guid landmarkId)
        {
            var landmark = await _context.Landmarks.FindAsync(landmarkId);
            return landmark is null ? null : MapToDto(landmark);
        }
        // #endregion GetLandmarkById

        // #region CreateLandmark
        public async Task<LandmarkResponseDto> CreateLandmarkAsync(CreateLandmarkDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Name))
                throw new InvalidOperationException("Name is required.");

            var whiteboardExists = await _context.Whiteboards.AnyAsync(w => w.Id == dto.WhiteboardId);
            if (!whiteboardExists)
                throw new InvalidOperationException($"Whiteboard '{dto.WhiteboardId}' does not exist.");

            var landmark = new Landmark
            {
                Id = Guid.NewGuid(),
                WhiteboardId = dto.WhiteboardId,
                Name = dto.Name,
                PositionX = dto.PositionX,
                PositionY = dto.PositionY,
            };

            _context.Landmarks.Add(landmark);
            await _context.SaveChangesAsync();

            return MapToDto(landmark);
        }
        // #endregion CreateLandmark

        // #region UpdateLandmarkName
        public async Task<LandmarkResponseDto?> UpdateLandmarkNameAsync(Guid landmarkId, UpdateLandmarkNameDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Name))
                throw new InvalidOperationException("Name is required.");

            var landmark = await _context.Landmarks.FindAsync(landmarkId);
            if (landmark is null) return null;

            landmark.Name = dto.Name;

            await _context.SaveChangesAsync();
            return MapToDto(landmark);
        }
        // #endregion UpdateLandmarkName

        // #region UpdateLandmarkPosition
        public async Task<LandmarkResponseDto?> UpdateLandmarkPositionAsync(Guid landmarkId, UpdateLandmarkPositionDto dto)
        {
            var landmark = await _context.Landmarks.FindAsync(landmarkId);
            if (landmark is null) return null;

            landmark.PositionX = dto.PositionX;
            landmark.PositionY = dto.PositionY;

            await _context.SaveChangesAsync();
            return MapToDto(landmark);
        }
        // #endregion UpdateLandmarkPosition

        // #region DeleteLandmark
        public async Task<bool> DeleteLandmarkAsync(Guid landmarkId)
        {
            var landmark = await _context.Landmarks.FindAsync(landmarkId);
            if (landmark is null) return false;

            _context.Landmarks.Remove(landmark);
            await _context.SaveChangesAsync();
            return true;
        }
        // #endregion DeleteLandmark

        // #region MapToDto
        private static LandmarkResponseDto MapToDto(Landmark landmark)
        {
            return new LandmarkResponseDto
            {
                Id = landmark.Id,
                WhiteboardId = landmark.WhiteboardId,
                Name = landmark.Name,
                PositionX = landmark.PositionX,
                PositionY = landmark.PositionY,
            };
        }
        // #endregion MapToDto
    }
    // #endregion LandmarkService
}

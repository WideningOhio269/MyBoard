using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MyBoard.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddFramePosition : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<double>(
                name: "PositionX",
                table: "Frames",
                type: "REAL",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<double>(
                name: "PositionY",
                table: "Frames",
                type: "REAL",
                nullable: false,
                defaultValue: 0.0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "PositionX",
                table: "Frames");

            migrationBuilder.DropColumn(
                name: "PositionY",
                table: "Frames");
        }
    }
}

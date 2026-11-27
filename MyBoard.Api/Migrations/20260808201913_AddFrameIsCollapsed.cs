using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MyBoard.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddFrameIsCollapsed : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsCollapsed",
                table: "Frames",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsCollapsed",
                table: "Frames");
        }
    }
}

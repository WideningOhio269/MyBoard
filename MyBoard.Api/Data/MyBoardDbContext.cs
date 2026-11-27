// MyBoard.Api/Data/MyBoardDbContext.cs
using Microsoft.EntityFrameworkCore;
using MyBoard.Api.Models;

namespace MyBoard.Api.Data;

/// <summary>
/// EF Core database context for MyBoard.
/// Configured for SQLite in development and PostgreSQL in production.
/// All schema changes must go through EF Core migrations - never edit the database directly.
/// </summary>
public class MyBoardDbContext : DbContext
{
    public MyBoardDbContext(DbContextOptions<MyBoardDbContext> options) : base(options) { }

    public DbSet<Whiteboard> Whiteboards => Set<Whiteboard>();
    public DbSet<Card> Cards => Set<Card>();
    public DbSet<Frame> Frames => Set<Frame>();
    public DbSet<ContentBlock> ContentBlocks => Set<ContentBlock>();
    public DbSet<CardLink> CardLinks => Set<CardLink>();
    public DbSet<Landmark> Landmarks => Set<Landmark>();
    public DbSet<Page> Pages => Set<Page>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // CardLink has two foreign keys pointing at the same Cards table.
        // EF Core cannot infer which navigation property maps to which key,
        // so we configure them explicitly to avoid ambiguity.
        modelBuilder.Entity<CardLink>(entity =>
        {
            entity.HasOne(cl => cl.SourceCard)
                  .WithMany(c => c.OutgoingLinks)
                  .HasForeignKey(cl => cl.SourceCardId)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(cl => cl.TargetCard)
                  .WithMany(c => c.IncomingLinks)
                  .HasForeignKey(cl => cl.TargetCardId)
                  .OnDelete(DeleteBehavior.Restrict);
        });

        // A ContentBlock belongs to either a Card or a Frame, never both.
        // Both foreign keys are nullable to support this pattern.
        modelBuilder.Entity<ContentBlock>(entity =>
        {
            entity.HasOne(cb => cb.Card)
                  .WithMany(c => c.ContentBlocks)
                  .HasForeignKey(cb => cb.CardId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(cb => cb.Frame)
                  .WithMany(f => f.ContentBlocks)
                  .HasForeignKey(cb => cb.FrameId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // Same nullable parent pattern for Pages.
        modelBuilder.Entity<Page>(entity =>
        {
            entity.HasOne(p => p.Card)
                  .WithMany(c => c.Pages)
                  .HasForeignKey(p => p.CardId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(p => p.Frame)
                  .WithMany(f => f.Pages)
                  .HasForeignKey(p => p.FrameId)
                  .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
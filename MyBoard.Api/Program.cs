using Microsoft.EntityFrameworkCore;
using MyBoard.Api.Data;
using MyBoard.Api.Services;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddDbContext<MyBoardDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection")));
builder.Services.AddScoped<IFrameService, FrameService>();
builder.Services.AddScoped<IContentBlockService, ContentBlockService>();
builder.Services.AddScoped<ILandmarkService, LandmarkService>();
builder.Services.AddScoped<ICardService, CardService>();

// Register CORS policy - allowed origins are read from appsettings, never hardcoded
builder.Services.AddCors(options =>
{
    options.AddPolicy("MyBoardCors", policy =>
    {
        var allowedOrigins = builder.Configuration
            .GetSection("AllowedOrigins")
            .Get<string[]>() ?? [];

        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference();
}

app.UseHttpsRedirection();

// CORS must be called after UseHttpsRedirection and before UseAuthorization
app.UseCors("MyBoardCors");

app.UseAuthorization();

app.MapControllers();

app.Run();
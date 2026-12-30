using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Infrastructure;

#nullable disable

namespace Gateway.Infrastructure.Data.Migrations;

// Additive only: the database defaults let an older build keep reading and inserting endpoints.
[DbContext(typeof(GatewayDbContext))]
[Migration("20261230000000_AddEndpointApiRules")]
public partial class AddEndpointApiRules : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<bool>(
            name: "RestrictToApiRules",
            table: "Endpoints",
            type: "boolean",
            nullable: false,
            defaultValue: false);

        migrationBuilder.AddColumn<string>(
            name: "StrippedRequestHeaders",
            table: "Endpoints",
            type: "character varying(4000)",
            maxLength: 4000,
            nullable: true);

        migrationBuilder.CreateTable(
            name: "EndpointApiRules",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                EndpointId = table.Column<Guid>(type: "uuid", nullable: false),
                Method = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                Path = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                IsEnabled = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_EndpointApiRules", x => x.Id);
                table.ForeignKey(
                    name: "FK_EndpointApiRules_Endpoints_EndpointId",
                    column: x => x.EndpointId,
                    principalTable: "Endpoints",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_EndpointApiRules_EndpointId_Method_Path",
            table: "EndpointApiRules",
            columns: new[] { "EndpointId", "Method", "Path" },
            unique: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "EndpointApiRules");
        migrationBuilder.DropColumn(name: "RestrictToApiRules", table: "Endpoints");
        migrationBuilder.DropColumn(name: "StrippedRequestHeaders", table: "Endpoints");
    }
}

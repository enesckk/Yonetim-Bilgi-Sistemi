using FluentValidation.TestHelper;
using PersonelYonetim.Application.Features.Events;
using PersonelYonetim.Domain.Enums;

namespace PersonelYonetim.Tests;

public class EventValidatorsTests
{
    [Fact]
    public void List_date_range_rejects_reversed_dates_and_allows_single_day()
    {
        var start = DateTime.UtcNow;
        var validator = new GetEventsQueryValidator();
        Assert.False(validator.Validate(new GetEventsQuery(FromUtc: start, ToUtc: start.AddDays(-1))).IsValid);
        Assert.True(validator.Validate(new GetEventsQuery(FromUtc: start, ToUtc: start)).IsValid);
        Assert.False(new PersonelYonetim.Application.Features.Map.GetSettlementSummariesQueryValidator().Validate(new PersonelYonetim.Application.Features.Map.GetSettlementSummariesQuery(FromUtc: start, ToUtc: start.AddDays(-1))).IsValid);
    }

    private static readonly DateTime PastDate = new(2024, 2, 10, 7, 0, 0, DateTimeKind.Utc);

    [Theory]
    [InlineData(EventStatus.Published)]
    [InlineData(EventStatus.Completed)]
    public void Create_accepts_past_event_with_settlement_only(EventStatus status)
    {
        var command = new CreateEventCommand
        {
            Title = "Geçmiş etkinlik",
            StartAtUtc = PastDate,
            Status = status,
            Settlements = [new EventSettlementInputDto { SettlementId = Guid.NewGuid() }]
        };

        new CreateEventCommandValidator().TestValidate(command).ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public void Update_accepts_completed_event_with_settlement_only()
    {
        var command = new UpdateEventCommand
        {
            Id = Guid.NewGuid(),
            Title = "Geçmiş etkinlik",
            StartAtUtc = PastDate,
            Status = EventStatus.Completed,
            Settlements = [new EventSettlementInputDto { SettlementId = Guid.NewGuid() }]
        };

        new UpdateEventCommandValidator().TestValidate(command).ShouldNotHaveAnyValidationErrors();
    }

    [Theory]
    [InlineData(EventStatus.Published, true)]
    [InlineData(EventStatus.Completed, false)]
    public void Create_requires_a_location_only_when_published(EventStatus status, bool requiresLocation)
    {
        var command = new CreateEventCommand
        {
            Title = "Konumsuz etkinlik",
            StartAtUtc = PastDate,
            Status = status
        };

        var result = new CreateEventCommandValidator().TestValidate(command);
        Assert.Equal(requiresLocation, result.Errors.Any(error => error.ErrorMessage.Contains("mahalle")));
    }
}

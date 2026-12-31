using System.Net;
using System.Net.Http.Json;
using NUnit.Framework;

namespace ApiTests;

[TestFixture]
public class BookingTests
{
    private ApiClient _api = null!;
    private Room _room = null!;

    [SetUp]
    public async Task SetUp()
    {
        _api = await ApiClient.SignedInAsNewUser();
        _room = await _api.CreateRoom(capacity: 4);
    }

    [TearDown]
    public void TearDown() => _api.Dispose();

    private BookingRequest Request(string start = "09:00", string end = "10:00", int attendees = 2, string? date = null) =>
        new(_room.Id, date ?? DateTime.UtcNow.AddDays(1).ToString("yyyy-MM-dd"), start, end, attendees);

    private async Task<Booking> BookOk(BookingRequest request)
    {
        var response = await _api.Book(request);
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        return (await response.Content.ReadFromJsonAsync<Booking>())!;
    }

    [Test]
    public async Task Book_ValidRequest_IsSavedForTheUser()
    {
        var booking = await BookOk(Request());

        var saved = await (await _api.GetBookings()).Content.ReadFromJsonAsync<Booking[]>();

        Assert.That(saved!.Length, Is.EqualTo(1));
        Assert.That(saved[0], Is.EqualTo(booking));
    }

    // Boundary: rooms are open 08:00 to 18:00.
    [TestCase("08:00", "09:00", HttpStatusCode.Created)]
    [TestCase("07:59", "09:00", HttpStatusCode.BadRequest)]
    [TestCase("17:00", "18:00", HttpStatusCode.Created)]
    [TestCase("17:00", "18:01", HttpStatusCode.BadRequest)]
    [TestCase("10:00", "10:00", HttpStatusCode.BadRequest)]
    public async Task Book_ChecksOpeningHours(string start, string end, HttpStatusCode expected)
    {
        var response = await _api.Book(Request(start, end));

        Assert.That(response.StatusCode, Is.EqualTo(expected));
    }

    // Boundary: this room holds 4 people.
    [TestCase(0, HttpStatusCode.BadRequest)]
    [TestCase(1, HttpStatusCode.Created)]
    [TestCase(4, HttpStatusCode.Created)]
    [TestCase(5, HttpStatusCode.BadRequest)]
    public async Task Book_ChecksCapacity(int attendees, HttpStatusCode expected)
    {
        var response = await _api.Book(Request(attendees: attendees));

        Assert.That(response.StatusCode, Is.EqualTo(expected));
    }

    // An existing booking runs 10:00 to 12:00. Touching its edges is fine; any overlap is not.
    [TestCase("09:00", "10:00", HttpStatusCode.Created)]
    [TestCase("12:00", "13:00", HttpStatusCode.Created)]
    [TestCase("09:00", "10:01", HttpStatusCode.Conflict)]
    [TestCase("11:59", "13:00", HttpStatusCode.Conflict)]
    [TestCase("10:30", "11:30", HttpStatusCode.Conflict)]
    [TestCase("09:00", "13:00", HttpStatusCode.Conflict)]
    public async Task Book_ChecksOverlap(string start, string end, HttpStatusCode expected)
    {
        await BookOk(Request("10:00", "12:00"));

        var response = await _api.Book(Request(start, end));

        Assert.That(response.StatusCode, Is.EqualTo(expected));
    }

    [TestCase("2020-01-01", "Date is in the past")]
    [TestCase("2099-02-30", "Date must be a valid YYYY-MM-DD")]
    public async Task Book_WithBadDate_ExplainsWhy(string date, string message)
    {
        var response = await _api.Book(Request(date: date));
        var body = await response.Content.ReadFromJsonAsync<ErrorBody>();

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That(body!.Error, Is.EqualTo(message));
    }

    [Test]
    public async Task Cancel_OwnBooking_RemovesIt()
    {
        var booking = await BookOk(Request());

        var first = await _api.Cancel(booking.Id);
        var second = await _api.Cancel(booking.Id);

        Assert.That(first.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        Assert.That(second.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task Cancel_SomeoneElsesBooking_Returns403()
    {
        var booking = await BookOk(Request());
        using var otherUser = await ApiClient.SignedInAsNewUser();

        var response = await otherUser.Cancel(booking.Id);

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));

        var mine = await (await _api.GetBookings()).Content.ReadFromJsonAsync<Booking[]>();
        Assert.That(mine!.Select(b => b.Id), Does.Contain(booking.Id));
    }

    [Test]
    public async Task Book_WithInvalidTimeFormat_Returns400()
    {
        var response = await _api.Book(Request(start: "25:00", end: "26:00"));

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [Test]
    public async Task GetBookings_ReturnsOnlyOwnBookings()
    {
        await BookOk(Request());
        using var otherUser = await ApiClient.SignedInAsNewUser();
        var otherRoom = await otherUser.CreateRoom(capacity: 4);
        var tomorrow = DateTime.UtcNow.AddDays(1).ToString("yyyy-MM-dd");
        (await otherUser.Book(new BookingRequest(otherRoom.Id, tomorrow, "09:00", "10:00", 2))).EnsureSuccessStatusCode();

        var mine = await (await _api.GetBookings()).Content.ReadFromJsonAsync<Booking[]>();
        var theirs = await (await otherUser.GetBookings()).Content.ReadFromJsonAsync<Booking[]>();

        Assert.That(mine!.Length, Is.EqualTo(1));
        Assert.That(theirs!.Length, Is.EqualTo(1));
        Assert.That(mine[0].Id, Is.Not.EqualTo(theirs[0].Id));
    }

    [Test]
    public async Task GetBookings_ReturnedInChronologicalOrder()
    {
        await BookOk(Request("14:00", "15:00"));
        await BookOk(Request("09:00", "10:00"));
        await BookOk(Request("11:00", "12:00"));

        var bookings = await (await _api.GetBookings()).Content.ReadFromJsonAsync<Booking[]>();

        Assert.That(bookings![0].Start, Is.EqualTo("09:00"));
        Assert.That(bookings[1].Start, Is.EqualTo("11:00"));
        Assert.That(bookings[2].Start, Is.EqualTo("14:00"));
    }

    [Test]
    public async Task Cancel_FreesTheSlotForRebooking()
    {
        var request = Request();
        var booking = await BookOk(request);

        await _api.Cancel(booking.Id);
        var rebookResponse = await _api.Book(request);

        Assert.That(rebookResponse.StatusCode, Is.EqualTo(HttpStatusCode.Created));
    }

    [Test]
    public async Task Book_SameTimeInDifferentRooms_Succeeds()
    {
        var secondRoom = await _api.CreateRoom(capacity: 6);
        var tomorrow = DateTime.UtcNow.AddDays(1).ToString("yyyy-MM-dd");
        await BookOk(Request());

        var response = await _api.Book(new BookingRequest(secondRoom.Id, tomorrow, "09:00", "10:00", 2));

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Created));
    }
}

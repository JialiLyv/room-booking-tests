using System.Net;
using NUnit.Framework;

namespace ApiTests;

[TestFixture]
public class AuthTests
{
    [Test]
    public async Task Login_WithWrongPassword_Returns401()
    {
        using var api = new ApiClient();
        var username = $"user-{Guid.NewGuid()}";
        await api.Register(username, "Passw0rd!");

        var response = await api.Login(username, "wrong-password");

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));
    }

    // Boundary: the minimum password length is 8.
    [TestCase("1234567", HttpStatusCode.BadRequest)]
    [TestCase("12345678", HttpStatusCode.Created)]
    public async Task Register_ChecksPasswordLength(string password, HttpStatusCode expected)
    {
        using var api = new ApiClient();

        var response = await api.Register($"user-{Guid.NewGuid()}", password);

        Assert.That(response.StatusCode, Is.EqualTo(expected));
    }

    [Test]
    public async Task Register_WithTakenUsername_Returns409()
    {
        using var api = new ApiClient();
        var username = $"user-{Guid.NewGuid()}";
        await api.Register(username, "Passw0rd!");

        var response = await api.Register(username, "Passw0rd!");

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Conflict));
    }

    [Test]
    public async Task Bookings_WithoutSignIn_Returns401()
    {
        using var api = new ApiClient();

        var response = await api.GetBookings();

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));
    }

    [TestCase("")]
    [TestCase("   ")]
    public async Task Register_WithBlankUsername_Returns400(string username)
    {
        using var api = new ApiClient();

        var response = await api.Register(username, "Passw0rd!");

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [Test]
    public async Task Login_WithNonexistentUser_Returns401()
    {
        using var api = new ApiClient();

        var response = await api.Login($"nobody-{Guid.NewGuid()}", "Passw0rd!");

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));
    }

    [Test]
    public async Task Register_TrimsWhitespace_SoTrailingSpaceIsDuplicate()
    {
        using var api = new ApiClient();
        var username = $"user-{Guid.NewGuid()}";
        await api.Register(username, "Passw0rd!");

        var response = await api.Register($" {username} ", "Passw0rd!");

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Conflict));
    }

    [Test]
    public async Task CreateBooking_WithoutSignIn_Returns401()
    {
        using var api = new ApiClient();

        var response = await api.Book(new BookingRequest("r1", "2099-01-01", "09:00", "10:00", 2));

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));
    }

    [Test]
    public async Task CancelBooking_WithoutSignIn_Returns401()
    {
        using var api = new ApiClient();

        var response = await api.Cancel("nonexistent-id");

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));
    }
}

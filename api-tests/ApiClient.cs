using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace ApiTests;

public record Room(string Id, string Name, int Capacity);
public record Login(string Token, string Username);
public record ErrorBody(string Error);
public record BookingRequest(string RoomId, string Date, string Start, string End, int Attendees);
public record Booking(string Id, string User, string RoomId, string Date, string Start, string End, int Attendees);

/// <summary>One client per signed-in user. Returns raw responses so tests can check status codes.</summary>
public sealed class ApiClient : IDisposable
{
    private readonly HttpClient _http = new()
    {
        BaseAddress = new Uri(Environment.GetEnvironmentVariable("BASE_URL") ?? "http://localhost:3000"),
    };

    public Task<HttpResponseMessage> Register(string username, string password) =>
        _http.PostAsJsonAsync("/api/users", new { username, password });

    public Task<HttpResponseMessage> Login(string username, string password) =>
        _http.PostAsJsonAsync("/api/login", new { username, password });

    public Task<HttpResponseMessage> Book(BookingRequest booking) => _http.PostAsJsonAsync("/api/bookings", booking);

    public Task<HttpResponseMessage> GetBookings() => _http.GetAsync("/api/bookings");

    public Task<HttpResponseMessage> Cancel(string id) => _http.DeleteAsync($"/api/bookings/{id}");

    public static async Task<ApiClient> SignedInAsNewUser()
    {
        var client = new ApiClient();
        var username = $"user-{Guid.NewGuid()}";
        (await client.Register(username, "Passw0rd!")).EnsureSuccessStatusCode();
        var response = (await client.Login(username, "Passw0rd!")).EnsureSuccessStatusCode();
        var login = await response.Content.ReadFromJsonAsync<Login>();
        client._http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", login!.Token);
        return client;
    }

    /// <summary>Needs the app to run with ENABLE_TEST_API=1.</summary>
    public async Task<Room> CreateRoom(int capacity)
    {
        var response = await _http.PostAsJsonAsync("/api/test/rooms", new { name = $"Room {Guid.NewGuid()}", capacity });
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<Room>())!;
    }

    public void Dispose() => _http.Dispose();
}

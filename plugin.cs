using System.Collections.Concurrent;
using System.Text.Json;
using System.Text.Json.Serialization;
using CodeAlta.Plugins.Abstractions;

[Plugin("favorite-provider-usage", DisplayName = "Favorite provider usage",
    Description = "Shows provider subscription limits above the prompt.", Frontends = PluginFrontends.Desktop)]
public sealed class FavoriteProviderUsagePlugin : PluginBase
{
    private readonly ConcurrentDictionary<UsageFilter, string> _readings = new();

    public override IEnumerable<PluginUiContribution> GetUiContributions()
    {
        yield return PluginUi.Content(PluginUiRegion.SessionStatus, static _ =>
            PluginRenderResult.FromHtml("""<span></span>""") with { Script = PluginScript.File("usage-popover.js") },
            "provider-usage-quick-view", order: int.MaxValue);
        yield return PluginUi.Content(PluginUiRegion.CommandBar, _ => _readings.IsEmpty ? null :
            PluginRenderResult.FromHtml(string.Concat(_readings.Values)) with { Script = PluginScript.File("usage-popover-data.js") },
            "provider-usage-quick-view-data");
    }

    public override IEnumerable<PluginCommandContribution> GetCommands()
    {
        foreach (var filter in Enum.GetValues<UsageFilter>())
        {
            yield return Command.Shell($"read-provider-usage-{filter.ToString().ToLowerInvariant()}",
                "Refresh the provider usage quick view.", (context, token) => ReadQuickViewAsync(context, filter, token)) with
            {
                ShowInCommandBar = false,
                ShowInCommandPalette = false,
                ShowInHelp = false,
            };
        }
    }

    private async ValueTask<PluginCommandResult> ReadQuickViewAsync(
        PluginCommandContext context, UsageFilter filter, CancellationToken cancellationToken)
    {
        var snapshot = await ReadUsageAsync(context.Services.Providers, filter, cancellationToken);
        var json = JsonSerializer.Serialize(snapshot, UsageJsonContext.Default.UsageSnapshot);
        // A new reading publishes even if the provider values are the same.
        _readings[filter] = $"""
            <input type="hidden" name="{filter.ToString().ToLowerInvariant()}" title="{Guid.NewGuid():N}" value="{PluginHtml.Encode(json)}">
            """;
        return PluginCommandResult.Handled;
    }

    private static async Task<UsageSnapshot> ReadUsageAsync(
        IPluginProviderService service, UsageFilter filter, CancellationToken cancellationToken)
    {
        var providers = service.List();
        var favoritesOnly = filter == UsageFilter.Favorites ||
            (filter == UsageFilter.Default && providers.Any(static provider => provider.Favorite is true));
        var selected = providers.Where(provider => !favoritesOnly || provider.Favorite is true)
            .OrderBy(static provider => provider.DisplayName, StringComparer.CurrentCultureIgnoreCase);

        var cards = await Task.WhenAll(selected.Select(async provider => new UsageCard(
            provider.ProviderKey,
            provider.DisplayName,
            await service.ReadUsageAsync(provider.ProviderKey, refresh: true, cancellationToken))));
        // The public provider list has no usage capability flag. Unsupported reads return without contacting the provider.
        if (!favoritesOnly)
            cards = cards.Where(static card => card.Usage.Supported).ToArray();

        var message = cards.Length != 0 ? null : favoritesOnly
            ? "No favorite providers. Star a provider in Settings → Providers, then refresh."
            : "No enabled providers report usage.";
        return new UsageSnapshot(cards, favoritesOnly, message);
    }

    private enum UsageFilter { Default, Favorites, All }
}

internal sealed record UsageSnapshot(UsageCard[] Cards, bool FavoritesOnly, string? Message);

internal sealed record UsageCard(string Key, string Name, ProviderUsageResponse Usage);

[JsonSourceGenerationOptions(JsonSerializerDefaults.Web)]
[JsonSerializable(typeof(UsageSnapshot))]
internal sealed partial class UsageJsonContext : JsonSerializerContext;

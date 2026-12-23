# Provider Usage for CodeAlta

See subscription limits and reset times without leaving the prompt. Click the blue horizontal chart icon just to the left of Browser and MCP to open the two-column quick view.

![The blue Provider usage chart button beside Browser and MCP in the prompt panel](docs/provider-usage-button.png)

The **Favorites** switch starts enabled when you have favorite providers. Turn it off to see all enabled providers that report usage. The header refresh button updates the visible providers. Click outside the popover or press Escape to dismiss it.

![Provider Usage in CodeAlta Desktop](docs/provider-usage.png)

## Install

In CodeAlta Desktop, open **Settings → Plugins → Install from Git** and enter `https://github.com/kzu/alta-usage`. Select **Repository root** and use `provider-usage` as the plugin ID. Review and approve the commit to load it.

If you installed the earlier `favorite-provider-usage` source, remove that source before installing `provider-usage`.

The plugin uses the public provider usage and prompt content APIs in CodeAlta Desktop 5.4.1 or later. Desktop versions that lend `ProviderIcon` show the icon and color selected in **Settings → Providers**. Earlier versions show default provider logos.

License terms are in [LICENSE](LICENSE).

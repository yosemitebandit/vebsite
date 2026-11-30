### dev

using zola 0.22.1 (matches `ZOLA_VERSION` in cloudflare pages; 0.23 drops shortcodes)

```
cd om2
zola serve
zola build
```

pre-push hook runs `zola build` (one-time setup per clone):

```
git config core.hooksPath .githooks
```

check external links now and then (slow; hits the network):

```
cd om2
zola check
```


### deploy
push to the `zola` branch to trigger a deploy with cloudflare pages

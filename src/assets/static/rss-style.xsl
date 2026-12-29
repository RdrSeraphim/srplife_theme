<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:atom="http://www.w3.org/2005/Atom"
  xmlns:dc="http://purl.org/dc/elements/1.1/"
  xmlns:content="http://purl.org/rss/1.0/modules/content/"
  exclude-result-prefixes="atom dc content">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes" />

  <xsl:template match="/">
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title><xsl:value-of select="/rss/channel/title" /> — RSS Feed</title>
        <style>
          /* === Sway / Catppuccin Mocha Theme — Inline for XSL === */

          :root {
            --cm-base: #1e1e2e;
            --cm-mantle: #181825;
            --cm-surface0: #313244;
            --cm-surface1: #45475a;
            --cm-surface2: #585b70;
            --cm-overlay0: #6c7086;
            --cm-overlay1: #7f849c;
            --cm-subtext0: #a6adc8;
            --cm-text: #cdd6f4;
            --cm-mauve: #cba6f7;
            --cm-peach: #fab387;
            --font-mono: 'Ioskeley Mono SemiCondensed', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          }

          html {
            box-sizing: border-box;
            font-size: 16px;
            color: var(--cm-text);
            font-family: var(--font-mono);
            background-color: var(--cm-base);
            background-image: url("/images/gate_mocha.webp");
            background-position: 50%;
            background-attachment: fixed;
          }

          *, *:before, *:after { box-sizing: inherit; }

          body {
            margin: 0;
            padding: 40px 20px;
            min-height: 100vh;
          }

          a {
            color: var(--cm-mauve);
            text-decoration: none;
          }
          a:hover { text-decoration: underline; }

          .container {
            max-width: 820px;
            margin: 0 auto;
          }

          /* Sway Window */
          .wm-window {
            background-color: var(--cm-base);
            border: 2px solid var(--cm-overlay0);
            margin-bottom: 30px;
            display: flex;
            flex-direction: column;
            transition: border-color 0.1s ease;
          }
          .wm-window:hover {
            border-color: var(--cm-mauve);
          }

          .wm-title-bar {
            background-color: var(--cm-mantle);
            border-bottom: 1px solid var(--cm-surface1);
            color: var(--cm-overlay1);
            padding: 6px 14px;
            font-size: 0.8rem;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
          }

          .wm-title-path {
            color: var(--cm-text);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .wm-title-label {
            color: var(--cm-mauve);
            flex-shrink: 0;
          }

          .wm-window-content {
            padding: 20px 24px;
            background-color: var(--cm-base);
            flex-grow: 1;
          }

          /* Feed-specific styles */
          .feed-banner {
            background-color: var(--cm-mantle);
            border: 1px solid var(--cm-surface1);
            padding: 14px 18px;
            margin-bottom: 22px;
            line-height: 1.6;
            font-size: 0.9rem;
            color: var(--cm-subtext0);
          }

          .feed-banner strong {
            color: var(--cm-text);
          }

          .feed-banner-badge {
            display: inline-block;
            background: var(--cm-surface0);
            color: var(--cm-peach);
            border: 1px solid var(--cm-peach);
            font-weight: 700;
            font-size: 0.72rem;
            letter-spacing: 0.04em;
            padding: 1px 6px;
            vertical-align: middle;
            margin-right: 8px;
          }

          .feed-banner code {
            display: inline-block;
            background: var(--cm-surface0);
            border: 1px solid var(--cm-surface2);
            color: var(--cm-mauve);
            padding: 1px 6px;
            font-size: 0.85em;
            word-break: break-all;
          }

          .feed-item {
            margin-bottom: 20px;
            padding-bottom: 20px;
            border-bottom: 1px solid var(--cm-surface0);
          }
          .feed-item:last-of-type {
            border-bottom: none;
            margin-bottom: 0;
            padding-bottom: 0;
          }

          .feed-item-title {
            margin: 0 0 6px 0;
            font-size: 1.2rem;
            letter-spacing: -0.02em;
          }
          .feed-item-title a {
            color: var(--cm-text);
          }
          .feed-item-title a:hover {
            color: var(--cm-mauve);
          }

          .feed-item-meta {
            font-size: 0.8rem;
            color: var(--cm-overlay1);
            margin-bottom: 8px;
          }

          .feed-item-description {
            line-height: 1.55;
            font-size: 0.92rem;
            color: var(--cm-subtext0);
          }

          .feed-footer {
            text-align: center;
            max-width: 820px;
            margin: 0 auto;
            padding: 10px 14px;
            font-size: 0.85rem;
            color: var(--cm-overlay1);
            background-color: var(--cm-mantle);
            border: 1px solid var(--cm-surface0);
          }

          @media (max-width: 600px) {
            body { padding: 16px 12px; }
            .wm-window-content { padding: 16px; }
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="wm-window">
            <div class="wm-title-bar">
              <span class="wm-title-path">~<xsl:value-of select="/rss/channel/path" /></span>
              <span class="wm-title-label">rss</span>
            </div>

            <div class="wm-window-content">
              <div class="feed-banner">
                <span class="feed-banner-badge">RSS</span>
                <strong>This is a web feed,</strong> also known as an RSS feed.
                <strong>Subscribe</strong> by copying this URL into your feed reader:
                <code><xsl:value-of select="/rss/channel/atom:link/@href" /></code>
              </div>

              <xsl:for-each select="/rss/channel/item">
                <article class="feed-item">
                  <h2 class="feed-item-title">
                    <a>
                      <xsl:attribute name="href">
                        <xsl:value-of select="link" />
                      </xsl:attribute>
                      <xsl:value-of select="title" />
                    </a>
                  </h2>
                  <div class="feed-item-meta">
                    <xsl:value-of select="pubDate" />
                    <xsl:if test="category">
                       · <xsl:value-of select="category" />
                    </xsl:if>
                  </div>
                  <div class="feed-item-description">
                    <xsl:value-of select="description" disable-output-escaping="yes" />
                  </div>
                </article>
              </xsl:for-each>
            </div>
          </div>

          <footer class="feed-footer">
            <xsl:value-of select="/rss/channel/title" /> ·
            <a>
              <xsl:attribute name="href">
                <xsl:value-of select="/rss/channel/link" />
              </xsl:attribute>
              Visit the site
            </a>
          </footer>
        </div>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>

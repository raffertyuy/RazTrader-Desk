"use client";

import { AsyncRegion, type AsyncRegionState } from "@/components/ui/async-region";
import type { NewsDto, NewsItemDto } from "@/lib/client/contracts/market-data";

import styles from "./research-workspace.module.css";

function safeArticleUrl(item: NewsItemDto): string | null {
  try {
    const url = new URL(item.articleUrl);
    return url.protocol === "https:" && url.hostname === item.articleHost ? url.toString() : null;
  } catch {
    return null;
  }
}

export function NewsPanel({
  state,
  onRetry,
}: Readonly<{ state: AsyncRegionState<NewsDto>; onRetry: () => void }>) {
  return (
    <AsyncRegion
      label="Market news"
      state={state}
      emptyMessage="No market news metadata is available."
      onRetry={onRetry}
    >
      {({ data }) => (
        <div className={styles.panelContents}>
          <h2>News</h2>
          <ul className={styles.newsList}>
            {data.items.map((item) => {
              const articleUrl = safeArticleUrl(item);
              return (
                <li key={item.id}>
                  <div>
                    {articleUrl === null ? (
                      <strong>{item.headline}</strong>
                    ) : (
                      <a
                        href={articleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        referrerPolicy="no-referrer"
                      >
                        {item.headline}
                      </a>
                    )}
                    <span>
                      {item.publisher} · {item.publishedAt}
                    </span>
                    <span>{item.articleHost}</span>
                    {item.summary === null ? null : <p>{item.summary}</p>}
                    {articleUrl === null ? <em>Link unavailable</em> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </AsyncRegion>
  );
}

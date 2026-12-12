import { Play, Youtube } from 'lucide-react';
import { VideoThumb } from '@/components/videos/video-thumb';
import { getLatestVideos, YOUTUBE_CHANNELS } from '@/lib/youtube';
import { siteConfig } from '@/lib/site-config';

/**
 * "Latest from YouTube" — the newest uploads as real links to youtube.com.
 *
 * Reads the cached list from `@/lib/youtube`; when the channel cannot be
 * reached the whole section disappears rather than showing a placeholder or an
 * old video dressed up as new. Videos always open on YouTube in a new tab.
 */
export async function LatestVideos({ limit = 4 }: { limit?: number }) {
  const videos = await getLatestVideos(limit);
  if (videos.length === 0) return null;

  const [lead, ...rest] = videos;
  const meta = (video: (typeof videos)[number]) =>
    [video.viewsLabel, video.publishedLabel].filter(Boolean).join(' · ');

  return (
    <section className="pt-12 lg:pt-14" aria-labelledby="videos-heading">
      <div className="container-narrow">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <span className="hc-label">{'// YouTube'}</span>
            <h2 id="videos-heading" className="hc-display mt-2 text-2xl sm:text-3xl">
              Latest from the channel
            </h2>
          </div>
          <a
            href={siteConfig.links.youtube}
            target="_blank"
            rel="noopener noreferrer"
            className="flex shrink-0 items-center gap-1.5 border-b border-primary/40 pb-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-primary transition-colors hover:border-foreground hover:text-foreground"
          >
            <Youtube className="h-3.5 w-3.5" aria-hidden="true" />
            All videos
          </a>
        </div>

        {/* All three channels, so a visitor can follow the one they care about. */}
        <div className="mb-4 flex flex-wrap gap-2">
          {YOUTUBE_CHANNELS.map((channel) => (
            <a
              key={channel.short}
              href={channel.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:border-primary hover:text-primary"
            >
              <Youtube className="h-3 w-3" aria-hidden="true" />
              {channel.short}
            </a>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr]">
          <a
            href={lead.watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary"
          >
            <span className="relative block aspect-video overflow-hidden bg-black">
              <VideoThumb
                videoId={lead.id}
                alt={lead.title}
                sizes="(max-width: 1024px) 100vw, 640px"
              />
              <span className="absolute inset-0 grid place-items-center">
                <span className="grid h-14 w-14 place-items-center rounded-full bg-primary/95 text-primary-foreground shadow-[0_0_28px_rgba(198,255,59,0.45)] transition-transform duration-200 group-hover:scale-105">
                  <Play className="h-6 w-6 translate-x-[1px]" fill="currentColor" aria-hidden="true" />
                </span>
              </span>

              {lead.isNew && (
                <span className="absolute left-2.5 top-2.5 rounded-md bg-primary px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-[0.12em] text-primary-foreground">
                  New
                </span>
              )}
              {lead.duration && (
                <span className="absolute bottom-2.5 right-2.5 rounded bg-black/85 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                  {lead.duration}
                </span>
              )}
            </span>

            <span className="flex flex-col gap-1.5 p-4">
              <span className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-primary">
                {lead.channelName}
              </span>
              <span className="line-clamp-2 text-[15px] font-bold leading-snug tracking-tight transition-colors group-hover:text-primary">
                {lead.title}
              </span>
              <span className="font-mono text-[10px] text-muted-foreground">{meta(lead)}</span>
            </span>
          </a>

          {rest.length > 0 && (
            <div className="flex flex-col gap-3.5">
              {rest.map((video) => (
                <a
                  key={video.id}
                  href={video.watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex gap-3 overflow-hidden rounded-xl border border-border bg-card p-2 transition-colors hover:border-primary hover:bg-primary/[0.04]"
                >
                  <span className="relative aspect-video w-[104px] flex-none overflow-hidden rounded-lg bg-black sm:w-[124px]">
                    <VideoThumb
                      videoId={video.id}
                      alt={video.title}
                      sizes="124px"
                    />
                    {video.duration && (
                      <span className="absolute bottom-1 right-1 rounded bg-black/85 px-1 py-0.5 font-mono text-[9px] font-bold text-white">
                        {video.duration}
                      </span>
                    )}
                  </span>
                  <span className="flex min-w-0 flex-col justify-center gap-1 py-0.5">
                    <span className="line-clamp-2 text-[12.5px] font-bold leading-snug tracking-tight transition-colors group-hover:text-primary">
                      {video.title}
                    </span>
                    <span className="font-mono text-[9.5px] text-muted-foreground">
                      {video.channelShort} · {meta(video)}
                    </span>
                  </span>
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

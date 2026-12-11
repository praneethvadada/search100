import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

export interface VideoInfo {
  width: number | null;
  height: number | null;
  durationSec: number | null;
}

/**
 * ffmpeg reads the original straight from a signed S3 URL, so a 200 MB video
 * is never downloaded whole. The container format is forced from the sniffed
 * file type and only network protocols are allowed, so a crafted file cannot
 * make ffmpeg open playlists or local files.
 */
function inputArgs(url: string, container: 'mp4' | 'webm'): string[] {
  return ['-protocol_whitelist', 'http,https,tcp,tls', '-f', container === 'mp4' ? 'mov' : 'matroska', '-i', url];
}

export async function isAvailable(binary: string): Promise<boolean> {
  try {
    await run(binary, ['-version'], { timeout: 10_000 });
    return true;
  } catch {
    return false;
  }
}

export async function probeVideo(ffprobe: string, url: string, container: 'mp4' | 'webm'): Promise<VideoInfo> {
  const { stdout } = await run(
    ffprobe,
    ['-v', 'error', ...inputArgs(url, container), '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json'],
    { timeout: 60_000, maxBuffer: 1024 * 1024 },
  );
  const data = JSON.parse(stdout) as {
    streams?: { codec_type?: string; width?: number; height?: number }[];
    format?: { duration?: string };
  };
  const video = data.streams?.find((s) => s.codec_type === 'video');
  const duration = Number(data.format?.duration);
  return {
    width: video?.width ?? null,
    height: video?.height ?? null,
    durationSec: Number.isFinite(duration) ? Math.round(duration) : null,
  };
}

/** One frame as PNG, taken a second in so it is rarely a black fade-in. */
export async function posterFrame(
  ffmpeg: string,
  url: string,
  container: 'mp4' | 'webm',
  durationSec: number | null,
): Promise<Buffer> {
  const at = durationSec !== null && durationSec >= 3 ? 1 : 0;
  const { stdout } = await run(
    ffmpeg,
    ['-hide_banner', '-loglevel', 'error', '-ss', String(at), ...inputArgs(url, container), '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', 'pipe:1'],
    { timeout: 120_000, maxBuffer: 64 * 1024 * 1024, encoding: 'buffer' },
  );
  if (!stdout.length) throw new Error('ffmpeg returned no frame');
  return stdout;
}

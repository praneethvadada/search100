import { Controller, Get, Header, NotFoundException, Query } from '@nestjs/common';
import type { SearchResponse, SuggestResponse } from '@search100/contracts';
import { z } from 'zod';
import { ZodPipe } from '../common/zod.pipe';
import { SearchService } from './search.service';

const slug = z
  .string()
  .regex(/^[a-z0-9-]{1,120}$/)
  .optional();

const searchQuery = z.object({
  q: z.string().max(200).default(''),
  city: slug,
  area: slug,
  category: slug,
  board: slug,
  page: z.coerce.number().int().min(1).max(50).default(1),
  // "17.49,78.39". Rounded to two decimals (about 1 km): enough to sort by
  // distance, cache-friendly, and never stored.
  near: z
    .string()
    .regex(/^-?\d{1,2}(\.\d+)?,-?\d{1,3}(\.\d+)?$/)
    .transform((v) => {
      const [lat, lng] = v.split(',').map((n) => Math.round(Number(n) * 100) / 100);
      return { lat, lng };
    })
    .refine((p) => Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180, 'Invalid coordinates')
    .optional(),
});

const suggestQuery = z.object({
  q: z.string().max(100).default(''),
  city: slug,
});

@Controller()
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get('search')
  @Header('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=600')
  async find(@Query(new ZodPipe(searchQuery)) query: z.infer<typeof searchQuery>): Promise<SearchResponse> {
    const response = await this.search.search(query);
    if (!response) throw new NotFoundException('No active city');
    return response;
  }

  @Get('suggest')
  @Header('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600')
  suggest(@Query(new ZodPipe(suggestQuery)) query: z.infer<typeof suggestQuery>): Promise<SuggestResponse> {
    return this.search.suggest(query.q, query.city);
  }
}

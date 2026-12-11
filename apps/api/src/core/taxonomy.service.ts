import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { RedisService, TAXONOMY_CHANNEL } from './redis.service';
import type { AreaT, BoardT, CategoryT, CityT, SlugLookup } from './taxonomy.types';

interface Snapshot {
  cities: CityT[];
  areas: AreaT[];
  categories: CategoryT[];
  boards: BoardT[];
  cityBySlug: Map<string, CityT>;
  cityById: Map<number, CityT>;
  areaByKey: Map<string, AreaT>;
  areaById: Map<number, AreaT>;
  areasByCity: Map<number, AreaT[]>;
  categoryBySlug: Map<string, CategoryT>;
  categoryById: Map<number, CategoryT>;
  boardBySlug: Map<string, BoardT>;
  boardById: Map<number, BoardT>;
}

const RELOAD_EVERY_MS = 5 * 60_000;

/**
 * Cities, areas, categories and boards held in memory. They are small and
 * change rarely, so URL resolution and query parsing never wait on MySQL.
 * Reloaded every few minutes and immediately when the worker announces a change.
 */
@Injectable()
export class TaxonomyService implements SlugLookup, OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TaxonomyService.name);
  private data: Snapshot = index([], [], [], []);
  private timer?: NodeJS.Timeout;
  /** Increments on every reload, so dependent caches know to rebuild. */
  version = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.reload();
    this.timer = setInterval(() => void this.safeReload(), RELOAD_EVERY_MS);
    this.timer.unref();
    const subscriber = this.redis.connection();
    subscriber.on('message', () => void this.safeReload());
    await subscriber.subscribe(TAXONOMY_CHANNEL);
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  async reload(): Promise<void> {
    const [cities, areas, categories, boards] = await Promise.all([
      this.prisma.city.findMany({
        where: { isActive: true },
        include: { state: { include: { country: true } } },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.area.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.category.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.board.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
    ]);
    this.data = index(
      cities.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        stateName: c.state.name,
        countryName: c.state.country.name,
        lat: Number(c.latitude),
        lng: Number(c.longitude),
        sortOrder: c.sortOrder,
      })),
      areas.map((a) => ({
        id: a.id,
        cityId: a.cityId,
        name: a.name,
        slug: a.slug,
        lat: Number(a.latitude),
        lng: Number(a.longitude),
      })),
      categories.map((c) => ({
        id: c.id,
        parentId: c.parentId,
        name: c.name,
        singular: c.singular,
        slug: c.slug,
        keywords: (c.keywords ?? '')
          .split(',')
          .map((k) => k.trim().toLowerCase())
          .filter(Boolean),
        sortOrder: c.sortOrder,
      })),
      boards.map((b) => ({
        id: b.id,
        name: b.name,
        shortName: b.shortName,
        slug: b.slug,
        sortOrder: b.sortOrder,
      })),
    );
    this.version++;
  }

  get cities(): CityT[] {
    return this.data.cities;
  }
  get categories(): CategoryT[] {
    return this.data.categories;
  }
  get boards(): BoardT[] {
    return this.data.boards;
  }
  get allAreas(): AreaT[] {
    return this.data.areas;
  }

  defaultCity(): CityT | undefined {
    return this.data.cities[0];
  }
  city(slug: string): CityT | undefined {
    return this.data.cityBySlug.get(slug);
  }
  cityById(id: number): CityT | undefined {
    return this.data.cityById.get(id);
  }
  area(cityId: number, slug: string): AreaT | undefined {
    return this.data.areaByKey.get(`${cityId}:${slug}`);
  }
  areaById(id: number): AreaT | undefined {
    return this.data.areaById.get(id);
  }
  areasOf(cityId: number): AreaT[] {
    return this.data.areasByCity.get(cityId) ?? [];
  }
  category(slug: string): CategoryT | undefined {
    return this.data.categoryBySlug.get(slug);
  }
  categoryById(id: number): CategoryT | undefined {
    return this.data.categoryById.get(id);
  }
  board(slug: string): BoardT | undefined {
    return this.data.boardBySlug.get(slug);
  }
  boardById(id: number): BoardT | undefined {
    return this.data.boardById.get(id);
  }

  /** The category and every parent above it, nearest first. */
  withAncestors(categoryId: number): number[] {
    const ids: number[] = [];
    let current = this.categoryById(categoryId);
    while (current && !ids.includes(current.id)) {
      ids.push(current.id);
      current = current.parentId ? this.categoryById(current.parentId) : undefined;
    }
    return ids;
  }

  private async safeReload(): Promise<void> {
    try {
      await this.reload();
    } catch (error) {
      this.logger.warn(`Taxonomy reload failed: ${(error as Error).message}`);
    }
  }
}

function index(cities: CityT[], areas: AreaT[], categories: CategoryT[], boards: BoardT[]): Snapshot {
  const areasByCity = new Map<number, AreaT[]>();
  for (const area of areas) {
    const list = areasByCity.get(area.cityId) ?? [];
    list.push(area);
    areasByCity.set(area.cityId, list);
  }
  return {
    cities,
    areas,
    categories,
    boards,
    cityBySlug: new Map(cities.map((c) => [c.slug, c])),
    cityById: new Map(cities.map((c) => [c.id, c])),
    areaByKey: new Map(areas.map((a) => [`${a.cityId}:${a.slug}`, a])),
    areaById: new Map(areas.map((a) => [a.id, a])),
    areasByCity,
    categoryBySlug: new Map(categories.map((c) => [c.slug, c])),
    categoryById: new Map(categories.map((c) => [c.id, c])),
    boardBySlug: new Map(boards.map((b) => [b.slug, b])),
    boardById: new Map(boards.map((b) => [b.id, b])),
  };
}

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../core/prisma.service';

@Injectable()
export class ContentService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Banners ──

  async getBanners() {
    const now = new Date();
    return this.prisma.banner.findMany({
      where: {
        isActive: true,
        OR: [{ startsAt: null }, { startsAt: { lte: now } }],
        AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: now } }] }],
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async getAllBanners() {
    return this.prisma.banner.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  async createBanner(data: {
    title: string;
    subtitle?: string;
    description?: string;
    ctaText?: string;
    ctaUrl?: string;
    imageKey?: string;
    sortOrder?: number;
    isActive?: boolean;
    startsAt?: Date;
    endsAt?: Date;
  }) {
    return this.prisma.banner.create({ data });
  }

  async updateBanner(id: number, data: Partial<Parameters<typeof this.createBanner>[0]>) {
    return this.prisma.banner.update({ where: { id }, data });
  }

  async deleteBanner(id: number) {
    return this.prisma.banner.delete({ where: { id } });
  }

  // ── Events ──

  async getEvents(limit = 6) {
    return this.prisma.event.findMany({
      where: { isActive: true, startsAt: { gte: new Date() } },
      orderBy: { startsAt: 'asc' },
      take: limit,
    });
  }

  async getAllEvents() {
    return this.prisma.event.findMany({ orderBy: { startsAt: 'desc' } });
  }

  async createEvent(data: {
    title: string;
    slug: string;
    description?: string;
    category?: 'HACKATHON' | 'COMPETITION' | 'EXHIBITION' | 'COLLEGE_FEST' | 'WORKSHOP' | 'SEMINAR' | 'OTHER';
    venue?: string;
    cityId?: number;
    imageKey?: string;
    ctaUrl?: string;
    startsAt: Date;
    endsAt?: Date;
    isActive?: boolean;
    isFeatured?: boolean;
  }) {
    return this.prisma.event.create({ data });
  }

  async updateEvent(id: number, data: Partial<Parameters<typeof this.createEvent>[0]>) {
    return this.prisma.event.update({ where: { id }, data });
  }

  async deleteEvent(id: number) {
    return this.prisma.event.delete({ where: { id } });
  }

  // ── Announcements ──

  async getAnnouncements(limit = 6) {
    const now = new Date();
    return this.prisma.announcement.findMany({
      where: {
        isActive: true,
        publishAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
      },
      orderBy: { publishAt: 'desc' },
      take: limit,
    });
  }

  async getAllAnnouncements() {
    return this.prisma.announcement.findMany({ orderBy: { publishAt: 'desc' } });
  }

  async createAnnouncement(data: {
    title: string;
    slug: string;
    body?: string;
    tag?: 'EXAMS' | 'ADMISSIONS' | 'SCHOLARSHIPS' | 'RESULTS' | 'DEADLINE' | 'NEW' | 'GENERAL';
    sourceUrl?: string;
    isActive?: boolean;
    publishAt?: Date;
    expiresAt?: Date;
  }) {
    return this.prisma.announcement.create({ data });
  }

  async updateAnnouncement(id: number, data: Partial<Parameters<typeof this.createAnnouncement>[0]>) {
    return this.prisma.announcement.update({ where: { id }, data });
  }

  async deleteAnnouncement(id: number) {
    return this.prisma.announcement.delete({ where: { id } });
  }

  // ── Offers ──

  async getOffers(limit = 6) {
    const now = new Date();
    return this.prisma.offer.findMany({
      where: {
        isActive: true,
        OR: [{ startsAt: null }, { startsAt: { lte: now } }],
        AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: now } }] }],
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async getAllOffers() {
    return this.prisma.offer.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async createOffer(data: {
    title: string;
    slug: string;
    description?: string;
    discount: string;
    institutionId?: number;
    imageKey?: string;
    ctaUrl?: string;
    isActive?: boolean;
    startsAt?: Date;
    endsAt?: Date;
  }) {
    return this.prisma.offer.create({ data });
  }

  async updateOffer(id: number, data: Partial<Parameters<typeof this.createOffer>[0]>) {
    return this.prisma.offer.update({ where: { id }, data });
  }

  async deleteOffer(id: number) {
    return this.prisma.offer.delete({ where: { id } });
  }

  // ── Enquiries ──

  async getEnquiries(status?: string) {
    return this.prisma.enquiry.findMany({
      where: status ? { status: status as any } : undefined,
      orderBy: { createdAt: 'desc' },
    });
  }

  async createEnquiry(data: {
    name: string;
    email: string;
    phone?: string;
    category?: string;
    message?: string;
    ip?: string;
  }) {
    return this.prisma.enquiry.create({ data });
  }

  async updateEnquiryStatus(id: number, status: 'NEW' | 'CONTACTED' | 'RESOLVED' | 'SPAM', note?: string) {
    return this.prisma.enquiry.update({
      where: { id },
      data: { status, ...(note !== undefined ? { note } : {}) },
    });
  }

  async getEnquiryStats() {
    const [total, newCount, contacted, resolved] = await Promise.all([
      this.prisma.enquiry.count(),
      this.prisma.enquiry.count({ where: { status: 'NEW' } }),
      this.prisma.enquiry.count({ where: { status: 'CONTACTED' } }),
      this.prisma.enquiry.count({ where: { status: 'RESOLVED' } }),
    ]);
    return { total, new: newCount, contacted, resolved };
  }

  // ── Featured Institutions ──

  async getFeaturedInstitutions(limit = 6) {
    return this.prisma.institution.findMany({
      where: { isFeatured: true, publicationStatus: 'PUBLISHED' },
      include: {
        primaryCategory: { select: { name: true, singular: true } },
        area: { select: { name: true } },
        boards: { include: { board: { select: { shortName: true } } } },
        media: { where: { kind: 'COVER', status: 'READY' }, take: 1 },
      },
      orderBy: { rankScore: 'desc' },
      take: limit,
    });
  }

  // ── Recently Added ──

  async getRecentInstitutions(limit = 8) {
    return this.prisma.institution.findMany({
      where: { publicationStatus: 'PUBLISHED' },
      include: {
        primaryCategory: { select: { name: true, singular: true } },
        area: { select: { name: true } },
        media: { where: { kind: 'COVER', status: 'READY' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  // ── Home page aggregate ──

  async getHomePageContent() {
    const [banners, events, announcements, offers, featured, recent] = await Promise.all([
      this.getBanners(),
      this.getEvents(4),
      this.getAnnouncements(4),
      this.getOffers(3),
      this.getFeaturedInstitutions(3),
      this.getRecentInstitutions(8),
    ]);
    return { banners, events, announcements, offers, featured, recent };
  }
}

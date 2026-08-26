const { z } = require('zod');

const coordinate = z.object({
  name: z.string().trim().max(100).default(''),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180)
});

const pathPoint = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  timestamp: z.coerce.number().optional(),
  accuracy: z.coerce.number().nonnegative().optional(),
  speed: z.coerce.number().nonnegative().optional(),
  altitude: z.coerce.number().optional()
});

const routeBody = z.object({
  title: z.string().trim().min(2).max(80),
  description: z.string().trim().max(2000).default(''),
  cover_images: z.array(z.string().max(500)).min(1).max(9),
  start_point: coordinate,
  end_point: coordinate,
  waypoints: z.array(coordinate).max(10).default([]),
  path: z.array(pathPoint).min(2).max(20000),
  distance: z.coerce.number().nonnegative().max(9999),
  difficulty: z.enum(['新手', '进阶', '高级']),
  best_seasons: z.array(z.enum(['春', '夏', '秋', '冬'])).max(4).default([]),
  road_condition: z.string().trim().max(500).default(''),
  scenic_spots: z.array(z.object({
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().max(500).default(''),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    image: z.string().max(500).optional()
  })).max(10).default([])
});

module.exports = { coordinate, pathPoint, routeBody };

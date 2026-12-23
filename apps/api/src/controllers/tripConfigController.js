// Path: goviet247/apps/api/src/controllers/tripConfigController.js
import { validateDestinationConfig, destinationConfig } from "../services/destinationService.js";
import { validateRegionalPricingConfig } from "../services/regionalPricing.js";
import pkg from "@prisma/client";

const { PrismaClient } = pkg;
const prisma = new PrismaClient();

// Việt: Default config cho tab Chuyến đi
const DEFAULT_TRIP_CONFIG = {
  maxStops: 10,
  minDistanceKm: 10,
  maxDistanceKm: 2000,
  quoteExpireSeconds: 120,
  riderBookingNotePlaceholder:
    "Ví dụ: Yêu cầu xe đời 2023+, xe biển trắng, có nhiều hành lý, có thú cưng, có em bé hoặc cần hỗ trợ đặc biệt.",
};

// Việt: Lấy record config duy nhất, nếu chưa có thì tự tạo
async function getOrCreateTripConfig() {
  let config = await prisma.tripConfig.findFirst({
    orderBy: { id: "asc" },
  });

  if (!config) {
    config = await prisma.tripConfig.create({
      data: DEFAULT_TRIP_CONFIG,
    });
  }

  return config;
}

/**
 * ============================================================
 * ADMIN API
 * GET /api/admin/trip-config
 * Lấy cấu hình chuyến đi
 * ============================================================
 */
export async function getTripConfig(req, res) {
  try {
    const config = await getOrCreateTripConfig();

    return res.json({
      success: true,
      item: config,
    });
  } catch (err) {
    console.error("getTripConfig error:", err);
    return res.status(500).json({
      success: false,
      message: "Lỗi server khi lấy cấu hình chuyến đi.",
    });
  }
}

/**
 * ============================================================
 * ADMIN API
 * PATCH /api/admin/trip-config
 * Cập nhật cấu hình chuyến đi
 * ============================================================
 */
export async function updateTripConfig(req, res) {
  try {
    const body = req.body || {};
    const current = await getOrCreateTripConfig();

    const updateData = {};
    if (body.regionalPricingConfig !== undefined) {
      const error = validateRegionalPricingConfig(body.regionalPricingConfig);
      if (error) return res.status(400).json({ success: false, message: error });
      if (typeof body.expectedUpdatedAt !== 'string' || body.expectedUpdatedAt !== current.updatedAt.toISOString()) return res.status(409).json({ success: false, message: 'Cấu hình đã thay đổi. Vui lòng tải lại trước khi lưu giá miền.' });
      if (Object.hasOwn(current.regionalPricingConfig || {}, 'SOUTH_LINK') && !Object.hasOwn(body.regionalPricingConfig, 'SOUTH_LINK')) {
        return res.status(409).json({ success: false, message: 'Cần Admin Web mới để lưu đủ bốn vùng giá; chưa thay đổi cấu hình.' });
      }
      updateData.regionalPricingConfig = body.regionalPricingConfig;
    }
    if (body.destinationServiceConfig !== undefined) {
      const error = validateDestinationConfig(body.destinationServiceConfig);
      if (error) return res.status(400).json({ success:false, message:error });
      updateData.destinationServiceConfig = destinationConfig(body.destinationServiceConfig);
    }
    for (const [field, max] of [['returnSuggestionRadiusKm', 500], ['returnSuggestionDays', 30]]) {
      if (body[field] === undefined) continue;
      const value = Number(body[field]);
      if (!Number.isInteger(value) || value < 1 || value > max) return res.status(400).json({ message: `${field}: 1–${max}` });
      updateData[field] = value;
    }

    if (body.riderBookingNotePlaceholder != null) {
      const value = String(body.riderBookingNotePlaceholder).trim();
      if (!value || value.length > 500) {
        return res.status(400).json({
          success: false,
          message: "Gợi ý ghi chú phải có nội dung và không vượt quá 500 ký tự.",
        });
      }
      updateData.riderBookingNotePlaceholder = value;
    }

    const integerFields = [
      "maxStops",
      "minDistanceKm",
      "maxDistanceKm",
      "quoteExpireSeconds",
    ];

    for (const field of integerFields) {
      if (body[field] != null) {
        const value = Number(body[field]);

        if (!Number.isFinite(value) || value < 0 || !Number.isInteger(value)) {
          return res.status(400).json({
            success: false,
            message: `${field} không hợp lệ.`,
          });
        }

        updateData[field] = value;
      }
    }

    const nextMaxStops = updateData.maxStops ?? current.maxStops;
    const nextMinDistanceKm = updateData.minDistanceKm ?? current.minDistanceKm;
    const nextMaxDistanceKm = updateData.maxDistanceKm ?? current.maxDistanceKm;
    const nextQuoteExpireSeconds =
      updateData.quoteExpireSeconds ?? current.quoteExpireSeconds;

    if (nextMaxStops < 0) {
      return res.status(400).json({
        success: false,
        message: "Số điểm dừng tối đa không hợp lệ.",
      });
    }

    if (nextMinDistanceKm < 0) {
      return res.status(400).json({
        success: false,
        message: "Quãng đường tối thiểu không hợp lệ.",
      });
    }

    if (nextMaxDistanceKm <= 0) {
      return res.status(400).json({
        success: false,
        message: "Quãng đường tối đa phải lớn hơn 0.",
      });
    }

    if (nextMinDistanceKm > nextMaxDistanceKm) {
      return res.status(400).json({
        success: false,
        message: "Quãng đường tối thiểu không được lớn hơn quãng đường tối đa.",
      });
    }

    if (nextQuoteExpireSeconds <= 0) {
      return res.status(400).json({
        success: false,
        message: "Thời gian hiệu lực báo giá phải lớn hơn 0 giây.",
      });
    }

    const updated = await prisma.tripConfig.update({
      where: { id: current.id, ...(body.regionalPricingConfig !== undefined ? { updatedAt: current.updatedAt } : {}) },
      data: updateData,
    });

    return res.json({
      success: true,
      message: "Cập nhật cấu hình chuyến đi thành công.",
      item: updated,
    });
  } catch (err) {
    if (err.code === 'P2025') return res.status(409).json({ success: false, message: 'Cấu hình vừa thay đổi. Vui lòng tải lại trước khi lưu.' });
    console.error("updateTripConfig error:", err);
    return res.status(500).json({
      success: false,
      message: "Lỗi server khi cập nhật cấu hình chuyến đi.",
    });
  }
}

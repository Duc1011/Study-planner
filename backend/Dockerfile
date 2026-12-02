# ── Stage: production ──────────────────────────────────────────
FROM node:20-alpine

# Cài thêm các tool cần thiết (OpenSSL bắt buộc cho Prisma)
RUN apk add --no-cache dumb-init openssl

WORKDIR /app

# Copy package files trước (tận dụng Docker layer cache)
COPY package*.json ./

# Chỉ cài production dependencies
RUN npm ci --only=production

# Generate Prisma client
COPY prisma ./prisma/
RUN npx prisma generate

# Copy source code
COPY src ./src/

# Tạo user không phải root và cấp quyền thư mục upload
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001 \
    && mkdir -p /app/public/uploads/avatars \
    && chown -R nodejs:nodejs /app

USER nodejs

EXPOSE 3000

# Dùng dumb-init để xử lý signals đúng cách
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "src/app.js"]

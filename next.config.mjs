/** @type {import('next').NextConfig} */
const nextConfig = {
  // Geliştirme sunucusuna yerel ağdaki cihazlardan (ör. http://192.168.1.x:3000, telefon testi)
  // erişilebilsin. Next.js 16 dev modunda localhost dışındaki origin'lerin dev isteklerini
  // engeller; engellenince sayfa JS yükleyemez ve "yükleniyor" ekranında kalır.
  // Yalnızca `next dev` için geçerlidir, production build'i etkilemez.
  allowedDevOrigins: ["192.168.1.*"],
};

export default nextConfig;

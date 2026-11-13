import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 이 프로젝트는 매 요청마다 DB를 조회하는 동적 페이지를 쓰므로 Cache Components는 끕니다.
  cacheComponents: false,
  // 개발 중 네트워크 주소(IP)로 접속할 때 필요합니다. 본인 IP가 다르면 추가하세요.
  allowedDevOrigins: ["10.216.247.158", "localhost", "127.0.0.1"],
};

export default nextConfig;

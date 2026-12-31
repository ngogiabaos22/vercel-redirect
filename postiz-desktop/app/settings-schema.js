// The settings a person can fill in. `callback` is the channel's id in Postiz,
// `redirect` marks those Postiz sends through redirectmeto.com while the
// address isn't https (the platform refuses http ones).
const key = (name, label, extra = {}) => ({ name, label, secret: /SECRET|KEY|TOKEN|PASS/.test(name), ...extra });

const groups = [
  {
    title: 'Mạng xã hội',
    note: 'Mỗi nền tảng yêu cầu bạn tạo một ứng dụng nhà phát triển, dán địa chỉ callback bên dưới vào đó rồi chép khoá về đây. WordPress, Bluesky, Dev.to, Hashnode, Medium, Lemmy, Nostr, Listmonk và Moltbook không cần khoá ở đây.',
    sections: [
      { title: 'Facebook và Instagram (qua trang Facebook)', link: 'https://developers.facebook.com/apps', callback: ['facebook', 'instagram'], keys: [key('FACEBOOK_APP_ID', 'App ID'), key('FACEBOOK_APP_SECRET', 'App secret')] },
      { title: 'Instagram (đăng nhập trực tiếp)', link: 'https://developers.facebook.com/apps', callback: ['instagram-standalone'], redirect: true, keys: [key('INSTAGRAM_APP_ID', 'App ID'), key('INSTAGRAM_APP_SECRET', 'App secret')] },
      { title: 'Threads', link: 'https://developers.facebook.com/apps', callback: ['threads'], redirect: true, keys: [key('THREADS_APP_ID', 'App ID'), key('THREADS_APP_SECRET', 'App secret')] },
      { title: 'YouTube', link: 'https://console.cloud.google.com/apis/credentials', callback: ['youtube'], keys: [key('YOUTUBE_CLIENT_ID', 'Client ID'), key('YOUTUBE_CLIENT_SECRET', 'Client secret')] },
      { title: 'Google Business Profile', hint: 'Để trống nếu dùng chung ứng dụng với YouTube.', link: 'https://console.cloud.google.com/apis/credentials', callback: ['gmb'], keys: [key('GOOGLE_GMB_CLIENT_ID', 'Client ID'), key('GOOGLE_GMB_CLIENT_SECRET', 'Client secret')] },
      { title: 'TikTok', link: 'https://developers.tiktok.com/apps', callback: ['tiktok'], redirect: true, keys: [key('TIKTOK_CLIENT_ID', 'Client key'), key('TIKTOK_CLIENT_SECRET', 'Client secret')] },
      { title: 'TikTok Business', link: 'https://business-api.tiktok.com/portal', callback: ['tiktok-business/'], redirect: true, keys: [key('TIKTOK_BUSINESS_CLIENT_ID', 'App ID'), key('TIKTOK_BUSINESS_CLIENT_SECRET', 'Secret')] },
      { title: 'X (Twitter)', link: 'https://developer.x.com/en/portal/dashboard', callback: ['x'], keys: [key('X_API_KEY', 'API key'), key('X_API_SECRET', 'API key secret')] },
      { title: 'LinkedIn', link: 'https://www.linkedin.com/developers/apps', callback: ['linkedin', 'linkedin-page'], keys: [key('LINKEDIN_CLIENT_ID', 'Client ID'), key('LINKEDIN_CLIENT_SECRET', 'Client secret')] },
      { title: 'Pinterest', link: 'https://developers.pinterest.com/apps/', callback: ['pinterest'], keys: [key('PINTEREST_CLIENT_ID', 'App ID'), key('PINTEREST_CLIENT_SECRET', 'App secret')] },
      { title: 'Reddit', link: 'https://www.reddit.com/prefs/apps', callback: ['reddit'], keys: [key('REDDIT_CLIENT_ID', 'Client ID'), key('REDDIT_CLIENT_SECRET', 'Client secret')] },
      { title: 'Telegram', hint: 'Tạo bot bằng @BotFather.', link: 'https://t.me/BotFather', keys: [key('TELEGRAM_BOT_NAME', 'Tên bot'), key('TELEGRAM_TOKEN', 'Token')] },
      { title: 'Discord', link: 'https://discord.com/developers/applications', callback: ['discord'], keys: [key('DISCORD_CLIENT_ID', 'Client ID'), key('DISCORD_CLIENT_SECRET', 'Client secret'), key('DISCORD_BOT_TOKEN_ID', 'Bot token')] },
      { title: 'Slack', link: 'https://api.slack.com/apps', callback: ['slack'], redirect: true, keys: [key('SLACK_ID', 'Client ID'), key('SLACK_SECRET', 'Client secret')] },
      { title: 'Mastodon', callback: ['mastodon'], keys: [key('MASTODON_URL', 'Địa chỉ máy chủ', { placeholder: 'https://mastodon.social' }), key('MASTODON_CLIENT_ID', 'Client key'), key('MASTODON_CLIENT_SECRET', 'Client secret')] },
      { title: 'Dribbble', link: 'https://dribbble.com/account/applications', callback: ['dribbble'], keys: [key('DRIBBBLE_CLIENT_ID', 'Client ID'), key('DRIBBBLE_CLIENT_SECRET', 'Client secret')] },
      { title: 'Tumblr', link: 'https://www.tumblr.com/oauth/apps', callback: ['tumblr'], keys: [key('TUMBLR_CLIENT_ID', 'Consumer key'), key('TUMBLR_CLIENT_SECRET', 'Consumer secret')] },
      { title: 'Twitch', link: 'https://dev.twitch.tv/console/apps', callback: ['twitch'], keys: [key('TWITCH_CLIENT_ID', 'Client ID'), key('TWITCH_CLIENT_SECRET', 'Client secret')] },
      { title: 'Kick', link: 'https://kick.com/settings/developer', callback: ['kick'], keys: [key('KICK_CLIENT_ID', 'Client ID'), key('KICK_SECRET', 'Client secret')] },
      { title: 'VK', callback: ['vk'], redirect: true, keys: [key('VK_ID', 'App ID')] },
      { title: 'Whop', callback: ['whop'], keys: [key('WHOP_CLIENT_ID', 'Client ID')] },
      { title: 'MeWe', callback: ['mewe'], keys: [key('MEWE_HOST', 'Địa chỉ máy chủ'), key('MEWE_APP_ID', 'App ID'), key('MEWE_API_KEY', 'API key')] },
      { title: 'Farcaster (Neynar)', link: 'https://dev.neynar.com', keys: [key('NEYNAR_CLIENT_ID', 'Client ID'), key('NEYNAR_SECRET_KEY', 'API key'), key('NEYNAR_APP_FID', 'App FID'), key('NEYNAR_APP_MNEMONIC', 'App mnemonic', { secret: true })] },
      { title: 'Skool (tiện ích Chrome)', hint: 'Mở Postiz trong Chrome từ biểu tượng ở khay hệ thống để dùng kênh này.', keys: [key('EXTENSION_ID', 'ID tiện ích')] },
    ],
  },
  {
    title: 'AI',
    note: 'Các tính năng viết nội dung, tạo ảnh và video chỉ hoạt động khi có khoá của nhà cung cấp. Bạn trả tiền trực tiếp cho họ.',
    sections: [
      { title: 'OpenAI (viết nội dung, ảnh, trợ lý)', link: 'https://platform.openai.com/api-keys', keys: [key('OPENAI_API_KEY', 'API key')] },
      { title: 'Video', keys: [key('FAL_KEY', 'fal.ai'), key('ELEVENSLABS_API_KEY', 'ElevenLabs'), key('EVOLINK_API_KEY', 'EvoLink (Seedance)')] },
      { title: 'Tìm kiếm web', link: 'https://tavily.com', keys: [key('TAVILY_API_KEY', 'Tavily')] },
      { title: 'Cắt video dài và chuẩn hoá video', hint: 'Cần cả Cloudflare R2 và các endpoint RunPod của riêng bạn (postiz-uploader).', link: 'https://www.runpod.io', keys: [key('RUNPOD_API_KEY', 'RunPod API key'), key('RUNPOD_ENDPOINT_ID', 'Endpoint chuẩn hoá', { secret: false }), key('RUNPOD_INGEST_ENDPOINT_ID', 'Endpoint ingest', { secret: false }), key('RUNPOD_CLIPPER_ENDPOINT_ID', 'Endpoint clipper', { secret: false }), key('DEEPGRAM_API_KEY', 'Deepgram')] },
    ],
  },
  {
    title: 'Lưu ảnh và video',
    note: 'Mặc định ảnh và video nằm trên máy này. Instagram, Threads, TikTok và một số nền tảng tự tải file từ một địa chỉ công khai, nên không lấy được từ máy bạn: để đăng ảnh/video lên đó, hãy dùng Cloudflare R2 (có gói miễn phí).',
    sections: [
      {
        title: 'Cloudflare R2',
        link: 'https://dash.cloudflare.com/?to=/:account/r2',
        keys: [
          { name: 'STORAGE_PROVIDER', label: 'Nơi lưu', options: [['', 'Trên máy này'], ['cloudflare', 'Cloudflare R2']] },
          key('CLOUDFLARE_ACCOUNT_ID', 'Account ID'), key('CLOUDFLARE_ACCESS_KEY', 'Access key ID'), key('CLOUDFLARE_SECRET_ACCESS_KEY', 'Secret access key'),
          key('CLOUDFLARE_BUCKETNAME', 'Tên bucket'), key('CLOUDFLARE_BUCKET_URL', 'Địa chỉ công khai của bucket', { placeholder: 'https://….r2.dev/' }), key('CLOUDFLARE_REGION', 'Region', { placeholder: 'auto' }),
        ],
      },
    ],
  },
  {
    title: 'Nâng cao',
    sections: [
      { title: 'Địa chỉ công khai', hint: 'Chỉ dùng khi bạn đã có đường hầm (ví dụ Cloudflare Tunnel) trỏ tới ứng dụng. Cần cho tự động trả lời bình luận Facebook/Instagram. Ai có địa chỉ này cũng thấy trang đăng nhập, nên hãy tắt đăng ký. Để đăng nhập từ máy khác, dùng email và mật khẩu ở mục owner trong file config.json (thư mục dữ liệu).', keys: [key('PUBLIC_URL', 'Địa chỉ', { placeholder: 'https://postiz.tenmien.com' }), { name: 'DISABLE_REGISTRATION', label: 'Đăng ký tài khoản mới', options: [['', 'Cho phép'], ['true', 'Tắt']] }, key('AUTOMATIONS_VERIFY_TOKEN', 'Mã xác minh webhook của Meta')] },
      { title: 'Gửi email', hint: 'Không bắt buộc. Khi bật, Postiz gửi thông báo tới email của bạn, và người đăng ký thêm phải xác nhận qua email.', keys: [key('OWNER_EMAIL', 'Email của bạn', { placeholder: 'ban@gmail.com' }), { name: 'EMAIL_PROVIDER', label: 'Cách gửi', options: [['', 'Không gửi'], ['nodemailer', 'SMTP'], ['resend', 'Resend']] }, key('EMAIL_FROM_NAME', 'Tên người gửi'), key('EMAIL_FROM_ADDRESS', 'Địa chỉ gửi'), key('EMAIL_HOST', 'Máy chủ SMTP'), key('EMAIL_PORT', 'Cổng SMTP'), { name: 'EMAIL_SECURE', label: 'Kết nối', options: [['', 'STARTTLS'], ['true', 'SSL/TLS']] }, key('EMAIL_USER', 'Tài khoản SMTP'), key('EMAIL_PASS', 'Mật khẩu SMTP'), key('RESEND_API_KEY', 'Resend API key')] },
      { title: 'Rút gọn liên kết', keys: [key('DUB_TOKEN', 'Dub'), key('SHORT_IO_SECRET_KEY', 'Short.io'), key('KUTT_API_KEY', 'Kutt'), key('LINK_DRIP_API_KEY', 'LinkDrip')] },
      { title: 'Trình chỉnh sửa ảnh Polotno', link: 'https://polotno.com', keys: [key('NEXT_PUBLIC_POLOTNO', 'API key')] },
      { title: 'Trang web WordPress, Mastodon… trong mạng nội bộ', keys: [{ name: 'DISABLE_SSRF_PROTECTION', label: 'Kết nối tới địa chỉ nội bộ', options: [['', 'Chặn (khuyên dùng)'], ['true', 'Cho phép']] }] },
    ],
  },
];

const names = new Set(groups.flatMap((g) => g.sections.flatMap((s) => s.keys.map((k) => k.name))));

module.exports = { groups, names };

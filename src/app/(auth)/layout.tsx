import Link from 'next/link'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left: branding */}
      <div className="hidden lg:flex gradient-hero flex-col justify-between p-10 text-white">
        <Link href="/" className="font-bold text-2xl">RiseUp</Link>
        <div>
          <blockquote className="text-2xl font-medium leading-relaxed mb-4">
            «Говори смелее. Практикуй английский через живые встречи.»
          </blockquote>
          <p className="text-white/70">Платформа для ведущих языковых клубов</p>
        </div>
        <p className="text-white/50 text-sm">RiseUp — клуб английского языка</p>
      </div>

      {/* Right: auth form */}
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="lg:hidden mb-8">
            <Link href="/" className="font-bold text-2xl bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
              RiseUp
            </Link>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}

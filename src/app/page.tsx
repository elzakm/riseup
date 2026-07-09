import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { BookOpen, Users, Zap, CheckCircle } from 'lucide-react'

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <span className="font-bold text-xl bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
            RiseUp
          </span>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Войти</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/register">Регистрация</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="gradient-hero text-white">
        <div className="max-w-5xl mx-auto px-4 py-24 text-center">
          <h1 className="text-4xl md:text-5xl font-bold mb-6 leading-tight">
            RiseUp — клуб английского языка
          </h1>
          <p className="text-xl md:text-2xl text-white/85 mb-10 max-w-2xl mx-auto leading-relaxed">
            Говори смелее. Практикуй английский через живые встречи и интерактивную платформу.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              size="xl"
              className="bg-white text-indigo-700 hover:bg-white/90 font-semibold shadow-lg"
              asChild
            >
              <Link href="/join">Я участник</Link>
            </Button>
            <Button
              size="xl"
              variant="outline"
              className="border-white text-white hover:bg-white/10 font-semibold"
              asChild
            >
              <Link href="/login">Я ведущий</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Three phases */}
      <section className="bg-white py-20">
        <div className="max-w-5xl mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-14 text-gray-900">
            Как устроен урок
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <PhaseCard
              icon={<BookOpen className="w-7 h-7 text-indigo-600" />}
              phase="01"
              title="Подготовка"
              description="Участники изучают слова, фразы и ключевые концепции до встречи — в своём темпе."
              color="bg-indigo-50"
            />
            <PhaseCard
              icon={<Zap className="w-7 h-7 text-violet-600" />}
              phase="02"
              title="Живая сессия"
              description="Ведущий управляет активностями в реальном времени: опросы, дискуссии, задания в парах."
              color="bg-violet-50"
            />
            <PhaseCard
              icon={<CheckCircle className="w-7 h-7 text-purple-600" />}
              phase="03"
              title="Домашняя работа"
              description="Закрепление материала: карточки, письменные задания, слова из живой сессии."
              color="bg-purple-50"
            />
          </div>
        </div>
      </section>

      {/* For participants */}
      <section className="bg-gray-50 py-20">
        <div className="max-w-5xl mx-auto px-4 text-center">
          <h2 className="text-2xl font-bold mb-4 text-gray-900">Как присоединиться</h2>
          <p className="text-gray-600 mb-8 max-w-lg mx-auto">
            Никакой регистрации — просто введите код сессии и своё имя.
          </p>
          <div className="flex justify-center gap-6 flex-col sm:flex-row">
            <FeatureItem text="Получите код от ведущего" />
            <FeatureItem text="Введите своё имя" />
            <FeatureItem text="Участвуйте в реальном времени" />
          </div>
          <div className="mt-10">
            <Button size="xl" asChild>
              <Link href="/join">Присоединиться к сессии</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* For hosts */}
      <section className="bg-white py-20">
        <div className="max-w-5xl mx-auto px-4">
          <div className="flex flex-col md:flex-row gap-12 items-center">
            <div className="flex-1">
              <h2 className="text-2xl font-bold mb-4 text-gray-900">Для ведущих</h2>
              <ul className="space-y-3 text-gray-600">
                {[
                  'Создавайте уроки с блоками подготовки, живой сессии и домашней работы',
                  'Запускайте сессии и управляйте текущим шагом',
                  'Добавляйте слова прямо во время встречи',
                  'Смотрите ответы участников в реальном времени',
                  'Сохраняйте историю всех сессий',
                ].map((item) => (
                  <li key={item} className="flex gap-3">
                    <CheckCircle className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                <Button asChild>
                  <Link href="/register">Начать бесплатно</Link>
                </Button>
              </div>
            </div>
            <div className="flex-1">
              <Users className="w-full h-40 text-indigo-100 p-4" />
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8 bg-white mt-auto">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-4 text-sm text-gray-500">
          <span className="font-semibold text-gray-700">RiseUp</span>
          <span>Платформа для интерактивных языковых уроков</span>
        </div>
      </footer>
    </div>
  )
}

function PhaseCard({ icon, phase, title, description, color }: {
  icon: React.ReactNode
  phase: string
  title: string
  description: string
  color: string
}) {
  return (
    <div className={`${color} rounded-2xl p-7`}>
      <div className="flex items-center gap-3 mb-4">
        {icon}
        <span className="text-xs font-bold text-gray-400 tracking-widest">{phase}</span>
      </div>
      <h3 className="font-semibold text-lg text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-600 text-sm leading-relaxed">{description}</p>
    </div>
  )
}

function FeatureItem({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 text-gray-700">
      <CheckCircle className="w-5 h-5 text-indigo-600 shrink-0" />
      <span className="text-sm font-medium">{text}</span>
    </div>
  )
}

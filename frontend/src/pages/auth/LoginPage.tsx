import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Lock, Mail } from 'lucide-react';

const schema = z.object({
  email: z.string().email('Correo inválido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
});

type FormData = z.infer<typeof schema>;

export function LoginPage() {
  const { login, isLoading } = useAuth();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    try {
      setSubmitting(true);
      await login(data.email, data.password);
      // Recarga completa para que App relea la sesión desde localStorage
      window.location.assign('/dashboard');
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Credenciales inválidas', 'destructive');
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Iniciar sesión</CardTitle>
        <CardDescription>Ingrese sus credenciales para acceder al consultorio</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Mail size={18} className="text-gray-400" />
              <Input
                {...register('email')}
                type="email"
                placeholder="correo@ejemplo.com"
                className="flex-1"
              />
            </div>
            {errors.email && (
              <p className="text-sm text-destructive">{errors.email.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Lock size={18} className="text-gray-400" />
              <Input {...register('password')} type="password" placeholder="••••••••" className="flex-1" />
            </div>
            {errors.password && (
              <p className="text-sm text-destructive">{errors.password.message}</p>
            )}
          </div>
          <Button type="submit" className="w-full" disabled={submitting || isLoading}>
            {submitting ? 'Iniciando...' : 'Iniciar sesión'}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex flex-col items-center gap-2">
        <p className="text-sm text-gray-600">
          ¿Nuevo aquí?{' '}
          <button onClick={() => window.location.assign('/register')} className="text-medical-600 font-medium underline">
            Crear cuenta
          </button>
        </p>
        <p className="text-sm text-gray-600">
          ¿Es paciente?{' '}
          <a href="/portal" className="text-medical-600 font-medium underline">
            Acceder a Mi Portal
          </a>
        </p>
      </CardFooter>
    </Card>
  );
}
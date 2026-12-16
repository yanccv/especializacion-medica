import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Lock, Mail, User, Phone } from 'lucide-react';

const schema = z.object({
  email: z.string().email('Correo inválido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
  full_name: z.string().min(2, 'El nombre es requerido'),
  cedula: z.string().min(6, 'Cédula inválida'),
  phone: z.string().min(1, 'El teléfono es requerido'),
});

type FormData = z.infer<typeof schema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const { register, isLoading } = useAuth();
  const { toast } = useToast();
  const {
    register: registerField,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: z.infer<typeof schema>) => {
    try {
      await register(data);
      toast('Éxito', 'Cuenta creada correctamente', 'success');
      navigate('/login');
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error al crear cuenta', 'destructive');
    }
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Crear cuenta</CardTitle>
        <CardDescription>Regístrese para acceder al consultorio médico</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Mail size={18} className="text-gray-400" />
              <Input
                {...registerField('email')}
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
              <Input {...registerField('password')} type="password" placeholder="••••••••" className="flex-1" />
            </div>
            {errors.password && (
              <p className="text-sm text-destructive">{errors.password.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <User size={18} className="text-gray-400" />
              <Input {...registerField('full_name')} type="text" placeholder="Juan Pérez" className="flex-1" />
            </div>
            {errors.full_name && (
              <p className="text-sm text-destructive">{errors.full_name.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-gray-400 text-sm">V-</span>
              <Input {...registerField('cedula')} type="text" placeholder="12345678" className="flex-1" />
            </div>
            {errors.cedula && (
              <p className="text-sm text-destructive">{errors.cedula.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Phone size={18} className="text-gray-400" />
              <Input {...registerField('phone')} type="tel" placeholder="04121234567" className="flex-1" />
            </div>
            {errors.phone && (
              <p className="text-sm text-destructive">{errors.phone.message}</p>
            )}
          </div>
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? 'Creando...' : 'Crear cuenta'}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex justify-center pt-6">
        <p className="text-sm text-gray-600">
          Ya tiene cuenta?{' '}
          <button onClick={() => navigate('/login')} className="text-medical-600 font-medium underline">
            Iniciar sesión
          </button>
        </p>
      </CardFooter>
    </Card>
  );
}
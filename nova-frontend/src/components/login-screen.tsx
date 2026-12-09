import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EVE_LOGIN_URL } from "@/api/client";

/** Full-screen login prompt shown when no browser session is active. */
export function LoginScreen() {
  return (
    <div className="flex h-full items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-lg bg-nova-accent text-xl font-bold text-white">
            N
          </div>
          <CardTitle className="text-xl">EVE Nova</CardTitle>
          <CardDescription>
            Sign in with your EVE Online character to access your maps.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild className="w-full" size="lg">
            <a href={EVE_LOGIN_URL}>Login with EVE</a>
          </Button>
          <p className="mt-3 text-center text-xs text-nova-muted">
            You'll be redirected to EVE Online to authorize.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
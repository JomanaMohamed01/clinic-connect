import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import { CalendarPlus, Clock, Loader2, Trash2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { AppHeader } from "@/components/AppHeader";
import { SiteFooter } from "@/components/SiteFooter";
import {
  type Appointment,
  cancelAppointment,
  ensureAuthReady,
  getAppointments,
  getSession,
} from "@/lib/clinic-storage";
import { isReceptionStaff } from "@/lib/reception-api";
import { formatSlotLabel, isPastVisit } from "@/lib/format-time";

export const Route = createFileRoute("/appointments")({
  head: () => ({
    meta: [
      { title: "My appointments — Bloom Clinic" },
      { name: "description", content: "View and manage your upcoming clinic visits." },
    ],
  }),
  beforeLoad: async () => {
    if (typeof window !== "undefined") {
      await ensureAuthReady();
      if (!getSession()) {
        throw redirect({ to: "/auth" });
      }
      if (await isReceptionStaff()) {
        throw redirect({ to: "/reception" });
      }
    }
  },
  component: AppointmentsPage,
});

function AppointmentsPage() {
  const navigate = useNavigate();
  const session = getSession();
  const [items, setItems] = useState<Appointment[]>([]);
  const [pending, setPending] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!session) return;
    void getAppointments(session.email)
      .then(setItems)
      .catch((err) => toast.error(err instanceof Error ? err.message : "Failed to load appointments"));
  }, [session?.email]);

  const sorted = items
    .filter((a) => !isPastVisit(a.date, a.time))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  const confirmCancel = async () => {
    if (!pending || cancelling) return;
    const id = pending;
    setCancelling(true);
    try {
      await cancelAppointment(id);
      setItems(session ? await getAppointments(session.email) : []);
      setPending(null);
      toast.success("Appointment cancelled");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not cancel appointment");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />
      {cancelling && (
        <div
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-background"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Cancelling appointment...</p>
        </div>
      )}
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-5 sm:py-10">
        <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl">My appointments</h1>
            <p className="mt-1 text-muted-foreground">
              {sorted.length
                ? `You have ${sorted.length} upcoming visit${sorted.length > 1 ? "s" : ""}.`
                : "No appointments yet."}
            </p>
          </div>
          <Button
            onClick={() => navigate({ to: "/doctors" })}
            className="h-11 w-full rounded-full bg-peach-gradient shadow-soft hover:opacity-95 sm:w-auto"
          >
            <CalendarPlus className="mr-2 h-4 w-4" />
            Book new
          </Button>
        </div>

        {sorted.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border/70 bg-card/50 p-10 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent">
              <CalendarPlus className="h-6 w-6 text-primary" />
            </div>
            <h3 className="font-display text-xl">Nothing booked yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Reserve your first 30-minute visit with one of our doctors.
            </p>
            <Link
              to="/doctors"
              className="mt-5 inline-flex h-11 items-center justify-center rounded-full bg-peach-gradient px-6 text-sm font-medium text-primary-foreground shadow-soft"
            >
              Choose a specialization
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {sorted.map((a) => (
              <li
                key={a.id}
                className="overflow-hidden rounded-3xl border border-border/60 bg-card shadow-soft"
              >
                <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:gap-4 sm:p-5">
                  <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
                    <div className="flex w-[4.5rem] shrink-0 flex-col items-center justify-center rounded-2xl bg-peach-gradient px-2 py-3 text-center text-primary-foreground sm:w-[5.25rem] sm:px-4">
                      <div className="text-[0.7rem] uppercase tracking-widest opacity-90">
                        {format(parseISO(a.date), "MMM")}
                      </div>
                      <div className="font-display text-3xl leading-none">
                        {format(parseISO(a.date), "d")}
                      </div>
                      <div className="mt-1 text-xs opacity-90">
                        {format(parseISO(a.date), "EEE")}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-lg leading-tight">{a.doctorName}</h3>
                      <p className="text-sm text-primary">{a.specialty}</p>
                      <div className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-4 sm:gap-y-1">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {formatSlotLabel(a.time)}
                          </span>
                        </span>
                        <span className="inline-flex min-w-0 items-center gap-1.5">
                          <User className="h-3.5 w-3.5 shrink-0" />
                          <span className="break-words">
                            {a.firstName} {a.lastName},{" "}
                            <span className="whitespace-nowrap">
                              {a.age} {a.age === 1 ? "year" : "years"}
                            </span>
                          </span>
                        </span>
                      </div>
                      {a.notes && (
                        <p className="mt-2 rounded-xl bg-muted/60 px-3 py-2 text-sm text-muted-foreground">
                          “{a.notes}”
                        </p>
                      )}
                    </div>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setPending(a.id)}
                    className="h-9 shrink-0 self-end rounded-full px-3 text-destructive hover:bg-destructive/10 hover:text-destructive sm:self-start"
                  >
                    <Trash2 className="mr-1.5 h-4 w-4" />
                    Cancel appointment
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
      <SiteFooter />

      <AlertDialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this appointment?</AlertDialogTitle>
            <AlertDialogDescription>
              This can’t be undone, do you want to cancel your appointment?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full sm:w-36">Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmCancel}
              className="rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90 sm:w-36"
            >
              Yes, cancel
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

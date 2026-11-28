import { createFileRoute, Link, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { ArrowLeft, CalendarIcon, Check, Clock, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import { formatSlotLabel } from "@/lib/format-time";
import { toast } from "sonner";
import { toastMissingField } from "@/lib/field-toast";
import { AppHeader } from "@/components/AppHeader";
import { SiteFooter } from "@/components/SiteFooter";
import {
  addAppointment,
  ensureAuthReady,
  generateTimeSlots,
  getDoctor,
  getSession,
  isSlotTaken,
  loadDoctors,
  refreshDoctorBookings,
} from "@/lib/clinic-storage";
import { isReceptionStaff } from "@/lib/reception-api";
import { getSpecialty, specialtySlug } from "@/lib/specialties";

export const Route = createFileRoute("/book/$doctorId")({
  head: () => ({
    meta: [
      { title: "Book an appointment — Bloom Clinic" },
      { name: "description", content: "Pick a date and time, then confirm your 30-minute visit." },
    ],
  }),
  beforeLoad: async ({ params }) => {
    if (typeof window === "undefined") return;
    await ensureAuthReady();
    if (!getSession()) {
      throw redirect({ to: "/auth" });
    }
    if (await isReceptionStaff()) {
      throw redirect({ to: "/reception" });
    }
    await loadDoctors();
    if (!getDoctor(params.doctorId)) {
      throw redirect({ to: "/doctors" });
    }
  },
  component: BookPage,
});

function BookPage() {
  const { doctorId } = Route.useParams();
  const navigate = useNavigate();
  const router = useRouter();
  const doctor = getDoctor(doctorId);

  const [date, setDate] = useState<Date | undefined>(undefined);
  const [dateOpen, setDateOpen] = useState(false);
  const [time, setTime] = useState<string | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<"male" | "female" | "">("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [, setBookingsTick] = useState(0);

  const slots = useMemo(() => generateTimeSlots(doctorId), [doctorId]);
  const dateStr = date ? format(date, "yyyy-MM-dd") : null;

  useEffect(() => {
    void refreshDoctorBookings(doctorId)
      .then(() => setBookingsTick((n) => n + 1))
      .catch((err) => toast.error(err instanceof Error ? err.message : "Failed to load availability"));
  }, [doctorId]);

  const isFriday = (d: Date) => d.getDay() === 5;
  const isPast = (d: Date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return d < today;
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    const session = getSession();
    if (!doctor) return;
    if (!date || !dateStr) return toastMissingField("Please pick a date");
    if (!time) return toastMissingField("Please pick a time");
    if (!firstName.trim()) return toastMissingField("Please enter your first name");
    if (!lastName.trim()) return toastMissingField("Please enter your last name");
    if (!age.trim()) return toastMissingField("Please enter your age");
    const ageNum = Number(age);
    if (!Number.isInteger(ageNum) || ageNum < 0 || ageNum > 100) {
      return toastMissingField("Please enter a valid age");
    }
    if (!gender) return toastMissingField("Please choose your gender");
    if (!session) return navigate({ to: "/auth" });
    if (isFriday(date)) return toast.error("Fridays are closed — please pick another day.");
    if (isSlotTaken(doctorId, dateStr, time)) {
      return toast.error("That slot was just taken. Please pick another time.");
    }

    setSubmitting(true);
    try {
      await addAppointment({
        userEmail: session.email,
        doctorId: doctor.id,
        doctorName: doctor.name,
        specialty: doctor.specialty,
        date: dateStr,
        time,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        age: ageNum,
        gender,
        notes: notes.trim(),
      });

      await navigate({ to: "/appointments" });
      if (router.state.location.pathname === "/appointments") {
        toast.success("Appointment confirmed!");
      }
    } catch (err) {
      await refreshDoctorBookings(doctorId);
      setBookingsTick((n) => n + 1);
      toast.error(err instanceof Error ? err.message : "Could not book appointment");
    } finally {
      setSubmitting(false);
    }
  };

  if (!doctor) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <AppHeader />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
        <Link
          to="/doctors/$specialty"
          params={{ specialty: specialtySlug(doctor.specialty) ?? "family-medicine" }}
          className="group mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="underline-offset-4 group-hover:underline">Choose a different doctor</span>
        </Link>

        {/* Doctor header */}
        <div className="mb-8 flex items-center gap-4 rounded-3xl border border-border/60 bg-card p-5 shadow-soft">
          <div
            className={`flex h-14 w-14 items-center justify-center rounded-2xl text-primary-foreground ${doctor.color}`}
          >
            {(() => {
              const Icon = getSpecialty(specialtySlug(doctor.specialty) ?? "")?.icon ?? Stethoscope;
              return <Icon className="h-7 w-7" aria-hidden="true" />;
            })()}
          </div>
          <div>
            <h2 className="font-display text-xl">{doctor.name}</h2>
            <p className="text-sm text-primary">{doctor.specialty}</p>
          </div>
        </div>

        <form onSubmit={handleConfirm} noValidate className="space-y-8">
          {/* Date */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-primary" />
              <h3 className="font-display text-lg">
                Pick a date
                <span className="text-red-600" aria-hidden="true"> *</span>
              </h3>
              <span className="text-xs text-muted-foreground">(Fridays closed)</span>
            </div>
            <Popover open={dateOpen} onOpenChange={setDateOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className={cn(
                    "h-12 w-full justify-start rounded-2xl text-left font-normal",
                    !date && "text-muted-foreground",
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {date ? format(date, "EEEE, MMMM d, yyyy") : "Choose a date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={date}
                  onSelect={(next) => {
                    setDate(next);
                    setTime(null);
                    if (next) setDateOpen(false);
                  }}
                  disabled={(d) => isFriday(d) || isPast(d)}
                  className={cn("pointer-events-auto p-3")}
                />
              </PopoverContent>
            </Popover>
          </section>

          {/* Time — only after a date is chosen */}
          {dateStr && (
            <section>
              <div className="mb-3 flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                <h3 className="font-display text-lg">
                  Pick a time
                  <span className="text-red-600" aria-hidden="true"> *</span>
                </h3>
                <span className="text-xs text-muted-foreground">(15 min each)</span>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {slots.map((s) => {
                  const taken = isSlotTaken(doctorId, dateStr, s);
                  const active = time === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={taken}
                      onClick={() => setTime(s)}
                      className={cn(
                        "rounded-xl border border-border/70 py-2 text-sm font-medium transition-all",
                        active
                          ? "border-transparent bg-peach-gradient text-primary-foreground shadow-soft"
                          : "bg-card hover:border-primary/40 hover:bg-accent/50",
                        taken && "cursor-not-allowed opacity-40 line-through",
                      )}
                    >
                      {formatSlotLabel(s)}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Patient details */}
          <section className="space-y-4 rounded-3xl border border-border/60 bg-card p-5 shadow-soft">
            <h3 className="font-display text-lg">Your details</h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="fn">
                  First name
                  <span className="text-red-600" aria-hidden="true"> *</span>
                </Label>
                <Input
                  id="fn"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value.replace(/\d/g, ""))}
                  required
                  className="h-11 rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ln">
                  Last name
                  <span className="text-red-600" aria-hidden="true"> *</span>
                </Label>
                <Input
                  id="ln"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value.replace(/\d/g, ""))}
                  required
                  className="h-11 rounded-xl"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="age">
                  Age
                  <span className="text-red-600" aria-hidden="true"> *</span>
                </Label>
                <Input
                  id="age"
                  inputMode="numeric"
                  autoComplete="off"
                  value={age}
                  onChange={(e) => setAge(e.target.value.replace(/\D/g, ""))}
                  required
                  className="h-11 rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label>
                  Gender
                  <span className="text-red-600" aria-hidden="true"> *</span>
                </Label>
                <RadioGroup
                  value={gender}
                  onValueChange={(v) => setGender(v as typeof gender)}
                  className="flex gap-2 pt-1"
                >
                  {(["female", "male"] as const).map((g) => (
                    <label
                      key={g}
                      className={cn(
                        "flex flex-1 cursor-pointer items-center justify-center rounded-xl border border-border/70 px-3 py-2 text-sm capitalize transition-colors",
                        gender === g
                          ? "border-transparent bg-peach-gradient text-primary-foreground"
                          : "hover:bg-accent/50",
                      )}
                    >
                      <RadioGroupItem value={g} className="sr-only" />
                      {g}
                    </label>
                  ))}
                </RadioGroup>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notes">Notes (optional)</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Anything the doctor should know?"
                rows={3}
                className="resize-none rounded-xl"
              />
            </div>
          </section>

          <Button
            type="submit"
            disabled={submitting}
            className="h-12 w-full rounded-full bg-peach-gradient text-base shadow-soft hover:opacity-95"
          >
            <Check className="mr-2 h-4 w-4" />
            Confirm reservation
          </Button>
        </form>
      </main>
      <SiteFooter />
    </div>
  );
}

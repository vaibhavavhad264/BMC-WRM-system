import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Calendar } from 'lucide-react';
import api from '../services/api';
import DashboardLayout from '../layouts/DashboardLayout';
import ComplaintTimeline from '../components/ComplaintTimeline';
import { Badge, Button, Card, CardBody, CardHeader } from '../components/ui';
import { formatDate, getCategoryLabel } from '../utils/formatters';

export default function ComplaintDetailPage() {
  const { id } = useParams();
  const [complaint, setComplaint] = useState(null);
  const [photoSrc, setPhotoSrc] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/complaints/${id}`)
      .then((res) => setComplaint(res.data.complaint))
      .catch((err) => setError(err.response?.data?.message || 'Unable to load complaint details.'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    let active = true;
    let objectUrl = '';

    if (!complaint?.photoUrl) {
      setPhotoSrc('');
      return undefined;
    }

    if (complaint.photoUrl.startsWith('/api/')) {
      const apiPath = complaint.photoUrl.replace(/^\/api/, '');
      api
        .get(apiPath, { responseType: 'blob' })
        .then((res) => {
          if (!active) return;
          objectUrl = URL.createObjectURL(res.data);
          setPhotoSrc(objectUrl);
        })
        .catch(() => {
          if (active) setPhotoSrc('');
        });
    } else {
      setPhotoSrc(complaint.photoUrl);
    }

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [complaint?.photoUrl]);

  return (
    <DashboardLayout
      title={complaint ? `Complaint ${complaint.complaintCode}` : 'Complaint Details'}
      breadcrumbs={[
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'Complaints', to: '/complaints' },
        { label: complaint?.complaintCode || 'Detail' },
      ]}
      actions={
        <Link to="/complaints">
          <Button size="sm" variant="secondary">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to List
          </Button>
        </Link>
      }
    >
      {loading ? (
        <div className="text-sm text-ink-muted py-12 text-center">Loading complaint timeline...</div>
      ) : error ? (
        <div className="p-4 rounded-card border border-red-200 bg-red-50 text-sm text-red-800">{error}</div>
      ) : (
        complaint && (
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-6">
              <Card>
                <CardHeader
                  title={getCategoryLabel(complaint.category)}
                  subtitle={`Reported ${formatDate(complaint.createdAt, true)}`}
                  action={<Badge status={complaint.status} />}
                />
                <CardBody className="space-y-4">
                  <div className="flex flex-wrap gap-4 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-water-600" />
                      Ward {complaint.wardCode} ({complaint.adminZoneCode}) · {complaint.locality}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      Assigned: {complaint.assignedTo?.name || 'Pending assignment'}
                    </span>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-line text-sm text-ink leading-relaxed">
                    {complaint.description}
                  </div>

                  {complaint.officerNotes && (
                    <div className="p-4 rounded-xl bg-water-50/70 border border-water-200 text-xs space-y-1">
                      <div className="font-semibold text-navy">Officer Inspection Notes</div>
                      <p className="text-ink-muted">{complaint.officerNotes}</p>
                    </div>
                  )}

                  {photoSrc && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-ink">Citizen Uploaded Photograph</div>
                      <img
                        src={photoSrc}
                        alt="Complaint evidence"
                        className="max-h-72 rounded-xl border border-line object-contain bg-slate-50"
                      />
                    </div>
                  )}
                </CardBody>
              </Card>
            </div>

            <div className="lg:col-span-5">
              <Card>
                <CardHeader title="Resolution Progress" subtitle="Status progression and officer audit trail" />
                <CardBody>
                  <ComplaintTimeline
                    status={complaint.status}
                    rejectionReason={complaint.rejectionReason}
                    statusHistory={complaint.statusHistory}
                  />
                </CardBody>
              </Card>
            </div>
          </div>
        )
      )}
    </DashboardLayout>
  );
}

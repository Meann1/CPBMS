import { RobotOutlined, SendOutlined, UserOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Avatar, Button, Form, Input, Space, Spin, Tag, Typography } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { PageTitle, SurfaceCard } from '../../../shared/components/PageElements';
import { useChat } from '../hooks';
import type { ChatMessage } from '../types';
import { citizenMessages, formatDateTime, getCitizenApiError } from '../utils';

const chatSchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, 'Vui lòng nhập câu hỏi.')
    .max(1000, 'Câu hỏi không được quá 1.000 ký tự.'),
});

type ChatForm = z.infer<typeof chatSchema>;

const suggestions = [
  'Tôi cần chuẩn bị giấy tờ gì để nộp hồ sơ?',
  'Làm thế nào để kiểm tra tiến độ hồ sơ?',
  'Tôi có thể bổ sung hồ sơ trực tuyến không?',
];

export function ChatbotPage() {
  const chat = useChat();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'ASSISTANT',
      content:
        'Xin chào! Tôi có thể hỗ trợ tra cứu chính sách công khai, thủ tục và giấy tờ cần chuẩn bị.',
      createdAt: new Date().toISOString(),
    },
  ]);
  const [failedQuestion, setFailedQuestion] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<ChatForm>({
    resolver: zodResolver(chatSchema),
    defaultValues: { question: '' },
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, chat.isPending]);

  const send = async ({ question }: ChatForm) => {
    const cleaned = question.trim();
    const userMessage: ChatMessage = {
      id: `user-${messages.length + 1}`,
      role: 'USER',
      content: cleaned,
      createdAt: new Date().toISOString(),
    };
    setMessages((current) => [...current, userMessage]);
    setFailedQuestion('');
    reset({ question: '' });
    try {
      const response = await chat.mutateAsync(cleaned);
      setMessages((current) => [...current, response.message]);
    } catch {
      setFailedQuestion(cleaned);
    }
  };

  const sendSuggestion = (question: string) => {
    setValue('question', question, { shouldValidate: true });
    void send({ question });
  };

  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        title="Trợ lý chính sách"
        subtitle="Hỏi đáp nhanh về chính sách đã công khai, thủ tục và giấy tờ."
      />
      <Alert
        showIcon
        type="info"
        title="Trợ lý không thay thế kết quả thẩm định chính thức"
        description="Không cung cấp thông tin nhận dạng cá nhân, mật khẩu hoặc tài liệu nhạy cảm trong cuộc trò chuyện."
      />

      <SurfaceCard className="citizen-chat-card">
        <div className="citizen-chat-history" aria-live="polite">
          {messages.map((messageItem) => (
            <div
              key={messageItem.id}
              className={`citizen-chat-message ${messageItem.role === 'USER' ? 'is-user' : 'is-assistant'}`}
            >
              <Avatar
                icon={messageItem.role === 'USER' ? <UserOutlined /> : <RobotOutlined />}
                style={{ background: messageItem.role === 'USER' ? '#1f6fb2' : '#2e8b65' }}
              />
              <div className="citizen-chat-bubble">
                <Typography.Paragraph style={{ whiteSpace: 'pre-line', marginBottom: 4 }}>
                  {messageItem.content}
                </Typography.Paragraph>
                {messageItem.relevantPolicies?.length ? (
                  <Space wrap style={{ marginBottom: 4 }}>
                    {messageItem.relevantPolicies.map((policy) => (
                      <Link key={policy.id} to={`/citizen/policies/${policy.id}`}>
                        <Tag color="blue">{policy.title}</Tag>
                      </Link>
                    ))}
                  </Space>
                ) : null}
                <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                  {formatDateTime(messageItem.createdAt)}
                </Typography.Text>
              </div>
            </div>
          ))}
          {chat.isPending && (
            <div className="citizen-chat-message is-assistant">
              <Avatar icon={<RobotOutlined />} style={{ background: '#2e8b65' }} />
              <div className="citizen-chat-bubble">
                <Spin size="small" /> Đang tìm thông tin phù hợp…
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {chat.isError && (
          <Alert
            closable
            showIcon
            type="error"
            title={citizenMessages.unavailable}
            description={getCitizenApiError(chat.error)}
            action={
              failedQuestion ? (
                <Button size="small" onClick={() => void send({ question: failedQuestion })}>
                  Gửi lại
                </Button>
              ) : undefined
            }
            onClose={() => chat.reset()}
          />
        )}

        <div className="citizen-chat-suggestions">
          <Typography.Text type="secondary">Câu hỏi gợi ý:</Typography.Text>
          <Space wrap>
            {suggestions.map((suggestion) => (
              <Button
                key={suggestion}
                size="small"
                disabled={chat.isPending}
                onClick={() => sendSuggestion(suggestion)}
              >
                {suggestion}
              </Button>
            ))}
          </Space>
        </div>

        <form onSubmit={handleSubmit(send)} noValidate className="citizen-chat-input">
          <Form component={false}>
            <Form.Item
              validateStatus={errors.question ? 'error' : undefined}
              help={errors.question?.message}
              style={{ flex: 1, margin: 0 }}
            >
              <Controller
                name="question"
                control={control}
                render={({ field }) => (
                  <Input.TextArea
                    {...field}
                    autoSize={{ minRows: 2, maxRows: 5 }}
                    placeholder="Nhập câu hỏi về chính sách hoặc thủ tục…"
                    disabled={chat.isPending}
                    onPressEnter={(event) => {
                      if (!event.shiftKey) {
                        event.preventDefault();
                        void handleSubmit(send)();
                      }
                    }}
                  />
                )}
              />
            </Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SendOutlined />}
              loading={chat.isPending}
              disabled={chat.isPending}
            >
              Gửi
            </Button>
          </Form>
        </form>
        <Typography.Text type="secondary">
          Câu hỏi cần xử lý chính thức? <Link to="/citizen/support">Gửi yêu cầu hỗ trợ</Link>.
        </Typography.Text>
      </SurfaceCard>
    </Space>
  );
}
